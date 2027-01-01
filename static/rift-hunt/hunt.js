import {aimTick,sights,wounds} from './precision.js';
import {missions} from './missions.js';
import {resetCrown} from './crowns.js';
import {ecology} from './ecology.js';
import {wildlife} from './herds.js';
import {hunter,tools} from './hunter.js';
import {fieldcraft,distance,bearing,wrap} from './fieldcraft.js';
import {predator,remember} from './predator.js';
export {distance,bearing,wrap};
import {migration,graze,avoidHerd} from './migration.js';
import {arrows,capacity,reloadTime,swapTime,cycle,patches} from './arrows.js';
import {landscape} from './valley.js';
// X/Z play plane. A positive yaw turns right from north (-Z).
export const health = 156;
const clamp = (x,v) => Math.max(-v,Math.min(v,x));
const bulk = 1.32;

export function createHunt(level, cue = () => {}, campaign=false, ballistics={}) {
  const {thickets,edge} = level;
  const terrain=level.paths?landscape(level):null;
  const territories=level.territories||[{name:'Grove',home:level.rex}];
  // The roster owns stable rig IDs. Only spawned animals enter gameplay systems.
  const p={},roster=territories.map(()=>({})),herd=[],state={p,herd,rex:null};
  const plants=patches(level);
  state.giants=migration(level);
  const plans=roster.map(()=>({}));
  let rex,plan=plans[0];

  // Swept circle against the same root masses used for sight, shots and bites.
  function clear(a,b,r=0) {
    const dx=b.x-a.x, dz=b.z-a.z, len=dx*dx+dz*dz;
    if(terrain){
      const steps=Math.ceil(Math.sqrt(len)*2);
      for(let i=0;i<=steps;i++){
        const f=i/(steps||1);
        if(terrain.gap(a.x+f*dx,a.z+f*dz)<r)return false;
      }
      return true;
    }
    for(const [x,z,size] of thickets) {
      const t=len ? Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/len)) : 0;
      if ((a.x+t*dx-x)**2+(a.z+t*dz-z)**2 < (size+r)**2) return false;
    }
    return true;
  }

  function move(body,dx,dz,r) {
    if(terrain){
      const {gap}=terrain;
      const x=body.x+dx,z=body.z+dz;
      if(gap(x,z)>=r){body.x=x;body.z=z;return;}
      // Slide parallel to the trail edge, including on diagonal bends.
      const u=gap(x+.12,z)-gap(x-.12,z),v=gap(x,z+.12)-gap(x,z-.12);
      const dot=(dx*u+dz*v)/(u*u+v*v||1);
      if(gap(x-dot*u,z-dot*v)>=r-.001){body.x=x-dot*u;body.z=z-dot*v;}
      else if(gap(x,body.z)>=r)body.x=x;
      else if(gap(body.x,z)>=r)body.z=z;
      return;
    }
    body.x+=dx; body.z+=dz;
    for(let pass=0;pass<3;pass++) {
      body.x=clamp(body.x,edge-r); body.z=clamp(body.z,edge-r);
      for(const [x,z,size] of thickets) {
        const d=Math.hypot(body.x-x,body.z-z);
        if(d<size+r) {
          body.x=x+(body.x-x)*(size+r)/d;
          body.z=z+(body.z-z)*(size+r)/d;
        }
      }
    }
  }

  // Flood the small static trail graph only when direct pursuit is blocked.
  // The reachable node closest to the hunter may be outside a narrow gap.
  const nodes = new Map(),step=terrain?2:1;
  const first=terrain?Math.ceil(bulk-edge):bulk-edge;
  for(let x=first;x<=edge-bulk;x+=step) for(let z=first;z<=edge-bulk;z+=step) {
    const node={x,z,links:[]};
    if(clear(node,node,bulk+.04)) nodes.set(x+','+z,node);
  }
  for(const n of nodes.values()) for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++) {
    const m=nodes.get((n.x+i*step)+','+(n.z+j*step));
    if(m && m!==n && clear(n,m,bulk)) n.links.push(m);
  }
  function route(goal) {
    let start, nearest=Infinity;
    for(const n of nodes.values()){
      n.parent=null;
      const d=distance(rex,n);
      if(d<nearest && clear(rex,n,bulk-.01)) {start=n;nearest=d;}
    }
    if(!start) return goal;
    const queue=[start];
    start.parent=start;
    let best=start,bestSquared=Infinity;
    for(const n of queue) {
      const squared=(n.x-goal.x)**2+(n.z-goal.z)**2;
      if(squared<bestSquared){
        best=n;bestSquared=squared;
        if(squared<step*step*.25)break;
      }
      for(const m of n.links) if(!m.parent) {m.parent=n;queue.push(m);}
    }
    while(best!==start && !clear(rex,best,terrain?bulk+.055:bulk-.01)) best=best.parent;
    return best;
  }

  const kit=hunter(state,terrain,clear,cue,move);
  function bite(r){
    const b=kit.repel(r);
    if(!b){state.hunter.hp=0;state.result='Caught';return;}
    state.hit=.22;state.hits++;r.pain=.24;r.repel=2.4;
    mode('hit',2.4);cue('impact',r,b);damage(r,38);
  }
  const tactics=terrain&&fieldcraft(state,terrain,level,clear,cue);
  const bands=wildlife(state,terrain,clear,move,cue);
  const world=ecology(state,terrain,clear,move,kit,cue,tactics?.signs);
  const chooseGoal=terrain&&predator(state,clear,cue,move,damage,mode,bite,bands);
  const journal=campaign&&terrain?missions(state,clear,roster,cue):null;
  function reset(checkpoint=0) {
    tactics?.reset();kit.reset();bands?.reset();world?.reset();
    graze(state.giants,0);
    Object.assign(p,{x:level.player[0],z:level.player[1],yaw:0});
    herd.length=0;
    roster.forEach((r,i)=>{
      const [x,z]=territories[i].home;
      Object.assign(r,{x,z,yaw:terrain?Math.PI:Math.PI+1.0,hp:health,id:i,home:{x,z},active:!terrain,
        bleeding:0,limp:0,wind:0,blind:0,venom:0,burn:0,pain:0,mode:'watch',timer:terrain?8+i:3.6,alert:0,sense:'',leg:0,interest:null,
        prey:null,meal:null,until:0,patrol:null,lastKnown:null,contact:-100,callAt:0,scan:0,trap:0,swing:0,tailAt:0,repel:0,step:0,foot:1,gait:0,shake:0,fall:0,visible:!terrain&&clear(p,r)});
      resetCrown(r,territories[i].crown);
      plans[i]={nextPlan:0,target:null};
    });
    if(!journal)herd.push(...roster);
    rex=state.rex=herd[0]??null;plan=plans[0];
    for(const plant of plants)plant.ready=0;
    Object.assign(state,{aim:sights(),time:0,shots:0,hits:0,kills:0,mag:capacity,reserve:40,
      drums:[10,10,10],stock:[40,0,0],type:0,next:0,swap:0,bolts:[],near:-1,
      arrowsDown:[],buffer:0,heavy:0,crafted:0,message:'',until:0,reload:0,shot:0,hit:0,
      recoil:0,pace:0,moving:false,result:'',fall:0,visible:!!rex?.visible});
    journal?.reset(checkpoint);
  }
  function mode(name,t) {
    if(rex.mode!==name){
      plans[rex.id].target=null;
      rex.rush=null;
      if(name!=='inspect')rex.inspect=null;
      rex.detour=null;
    }
    if(name!=='hunt'&&name!=='pounce')rex.prey=null;
    if(name!=='feast')rex.meal=null;
    rex.mode=name; rex.timer=t;
    if(name==='roar'||name==='bite'||name==='death'||name==='hit') cue(name,rex);
  }
  function inventory(){
    state.mag=state.drums[state.type];state.reserve=state.stock[state.type];
  }
  function reload(){
    if(!state.reload&&!state.swap&&state.reserve&&state.mag<capacity){
      state.reload=reloadTime;cue('reload');
    }
  }
  function action(code,trapModifier=false,shift=false){
    if(state.result||state.kills===territories.length)return;
    if(tactics&&trapModifier&&/^Digit[1-6]$/.test(code)){
      if(!state.hunter.attack)tactics.action('KeyT',Number(code[5]));
      return;
    }
    const wasBow=state.hunter.weapon==='bow';
    if(kit.action(code)||tactics?.action(code))return;
    if(!wasBow&&state.hunter.weapon==='bow'&&!state.mag&&code==='Digit'+(state.type+1))reload();
    // A tap can start and end between render frames. Accept one press
    // near the end of the cycle without making a held trigger fire twice.
    if(code==='Space'&&wasBow&&!state.swap&&!state.reload&&state.mag&&state.shot<.09&&
      (!tactics||state.field.choice<0&&!state.field.building)){
      if(shift||state.aim.active){
        if(state.aim.active&&!state.hunter.winded&&state.shot<=0)state.aim.draw=true;
        state.buffer=0;
      }else state.buffer=.1;
    }
    if(code==='KeyR')reload();
    if(code==='KeyE'){
      if(state.hunter.focus?.kind==='arrow'){
        const a=state.hunter.focus;
        const index=state.arrowsDown.indexOf(a);
        state.hunter.focus=null;
        if(index<0)return;
        state.arrowsDown.splice(index,1);
        state.stock[a.type]++;inventory();
        state.message='RECOVERED  ·  '+arrows[a.type].name.toUpperCase()+' ARROW';
        state.until=state.time+1.1;cue('pluck');
        if(!state.mag&&state.hunter.weapon==='bow')reload();
        return;
      }
      const plant=plants[state.near];
      if(!plant||plant.ready>state.time||distance(p,plant)>4.6)return;
      const a=arrows[plant.type];
      state.stock[plant.type]+=a.yield;
      plant.ready=state.time+45;
      state.message='+'+a.yield+' '+a.name.toUpperCase()+' ARROWS';
      if(plant.type===0){
        const wood=state.hunter.weapon==='axe'?4:2;
        (state.field||state.hunter).wood+=wood;state.message+=' · +'+wood+' WOOD';
      }
      if(state.hunter.weapon!=='bow')state.hunter.work=.54;
      state.until=state.time+1.65;state.crafted+=a.yield;
      inventory();cue('craft');
      if(tactics)state.field.noise={...p,t:state.time,radius:state.hunter.weapon==='axe'?28:18};
      if(!state.mag&&state.hunter.weapon==='bow')reload();
    }
    const slot=['Digit1','Digit2','Digit3'].indexOf(code);
    if(slot>=0&&slot!==(state.swap?state.next:state.type)){
      if(slot===state.type){state.swap=0;return;}
      state.reload=0;state.next=slot;state.swap=swapTime;cue('swap');
    }
  }
  function shoot(line){
    state.shots++;state.drums[state.type]--;inventory();
    state.buffer=0;state.shot+=cycle;state.recoil=.066;
    const type=state.type;
    state.bolts.push({x:p.x,z:p.z,fromX:p.x,fromZ:p.z,yaw:p.yaw,type,travel:0,id:state.shots,...line});
    if(tactics)state.field.noise={x:p.x,z:p.z,t:state.time,radius:38};
    cue('shot',p);
    if(!state.mag)reload();
  }
  function damage(r,amount){
    const last=r.hp;
    r.hp=Math.max(0,last-amount);
    rex=r;
    if(!r.hp){
      mode('death',2.3);state.kills++;state.rex=r;
      if(state.kills===territories.length)state.bolts.length=0;
    }else if(Math.ceil(last/26)>Math.ceil(r.hp/26)&&r.mode==='run')mode('hit',.82);
  }
  // Keep the pickup on the walkable side of cover. Visual anchors can be
  // deeper in a thicket, or attached to a moving bone until a rex falls.
  function lodge(b,r){
    if(b.tool)return;
    const {x,z,id,type,yaw}=b;
    state.arrowsDown.push({kind:'arrow',x,z,id,type,yaw,target:r?.id});
    if(state.arrowsDown.length>18)state.arrowsDown.shift();
  }
  // Sweep each projectile at its own speed. Substeps cannot skip either a wall
  // or a crossing animal. Only rapid fire gets vertical aim assistance.
  function flight(dt){
    for(let i=state.bolts.length-1;i>=0;i--){
      const b=state.bolts[i],u=Math.sin(b.yaw),v=-Math.cos(b.yaw);
      if(world&&!b.targets)world.prepare(b);
      const tool=tools[b.tool],speed=b.precise?(86+42*b.charge)*Math.cos(b.pitch):tool?.speed||82;
      const rise=b.precise?Math.tan(b.pitch):0;
      const steps=Math.ceil(dt*speed/.44),step=dt*speed/steps;
      let spent=false;
      for(let n=0;n<steps&&!spent;n++){
        b.x+=u*step;b.z+=v*step;b.travel+=step;
        if(b.precise)b.y+=step*rise;
        const soil=b.precise&&b.y<=(ballistics.ground?.(b.x,b.z)??0);
        const limit=b.travel>(tool?.range||49)||(!tool&&Math.max(Math.abs(b.x),Math.abs(b.z))>edge);
        if(soil||limit||!clear(b,b)){
          b.x-=u*step;b.z-=v*step;
          if(tool)kit.drop(b);
          else{
            if(b.precise&&limit&&!soil){spent=true;break;}
            b.cover=!limit&&!soil;
            lodge(b);
            cue('miss',b);
          }
          spent=true;break;
        }
        if(world?.contact(b,ballistics.ground)){spent=true;break;}
        for(const r of herd){
          if(!r.hp)continue;
          const x=r.x-b.x,z=r.z-b.z;
          if(b.precise){
            if(x*x+z*z>81)continue;
            b.strike=ballistics.trace?.(r,b,step);
            if(!b.strike)continue;
          }else{
            const width=1.24+Math.abs(Math.sin(r.yaw-b.yaw))*1.55+.022*b.travel;
            if(Math.abs(x*v-z*u)>width||Math.abs(x*u+z*v)>1.65)continue;
          }
          spent=true;state.hit=.16;state.hits++;
          r.pain=.24;rex=r;
          if(tactics)remember(r,{x:b.fromX,z:b.fromZ},state.time);
          if(!r.active||r.mode==='watch'){
            r.active=true;r.interest=null;
            if(r.mode!=='snared')mode('roar',1.32);
          }
          const zone=b.strike?.zone;
          if(zone){
            state.aim.report=wounds[zone].label;
            state.aim.until=state.time+1.28;
            if(zone==='neck')r.bleeding=4;
            if(zone==='lungs')r.wind=6;
            if(zone==='leg')r.limp=5;
            if(zone==='eye')r.blind=3.5;
            if(zone==='mouth'||zone==='leg'||zone==='eye'){
              r.rush=null;r.swing=0;
              if(r.mode!=='snared')mode('hit',zone==='mouth'?1.65:zone==='eye'?1.1:.46);
            }
          }
          if(b.type===1&&zone!=='skull')r.venom=4;
          if(b.type===2&&zone!=='skull')r.burn=2.6;
          const amount=tool?.damage||arrows[b.type].damage*(zone?wounds[zone].scale*b.power:1);
          if(!tool){
            if(zone!=='skull')lodge(b,r);
            b.heavy=zone!=='skull'&&Math.ceil(r.hp/26)>Math.ceil((r.hp-amount)/26);
            if(b.heavy)state.heavy=.2;
          }
          kit.drop(b,r);cue(zone==='skull'?'deflect':'impact',r,b);
          damage(r,amount);
          if(state.kills===territories.length)return;
          break;
        }
      }
      if(spent)state.bolts.splice(i,1);
    }
  }
  function pursue(dt) {
    const d=distance(p,rex), angle=wrap(bearing(rex,p)-rex.yaw);
    if(rex.repel>0){
      if(rex.repel>1.74)move(rex,-Math.sin(rex.yaw)*dt*6,Math.cos(rex.yaw)*dt*6,bulk);
      rex.repel=Math.max(0,rex.repel-dt);rex.timer=rex.repel;
      return;
    }
    if(rex.blind>0&&rex.mode!=='snared'){
      // Blind rexes lose their target and cannot turn to bite.
      rex.sense='';rex.timer=Math.max(0,rex.timer-dt);
      if(!rex.timer&&rex.mode!=='recover')mode('recover',rex.blind);
      rex.yaw+=dt*.78*Math.sin(4*rex.blind);
      return;
    }
    if(kit.sweep(rex,dt,d,angle))return;
    let goal;
    if(terrain){
      goal=chooseGoal(rex,dt,d,angle);
      if(!goal)return;
    }else{
      // The original grove starts with an unavoidable challenge.
      rex.timer-=dt;
      if(rex.mode==='watch'&&(rex.timer<=0||d<15))mode('roar',1.32);
      if(rex.mode==='roar')rex.yaw+=clamp(angle,dt*1.8);
      if(rex.mode==='bite'){
        if(rex.timer<=0){
          if(d<7.05&&rex.visible&&Math.abs(angle)<1.04)bite(rex);
          else mode('recover',1.1);
        }
        return;
      }
      if(rex.timer>0)return;
      if(d<6.45&&rex.visible&&Math.abs(angle)<.72){mode('bite',.56);return;}
      mode('run',0);goal=p;
    }
    let {target,nextPlan}=plan;
    // Keep a little clearance on direct runs. A coarse sight sample can
    // miss the tip of a root that blocks the next movement substep.
    if(clear(rex,goal,terrain?bulk+.055:bulk-.01)) {target=goal;nextPlan=0;}
    else if(state.time>=nextPlan || !target || distance(rex,target)<.2) {
      target=route(goal);nextPlan=state.time+.23;
    }
    plan.target=target;plan.nextPlan=nextPlan;
    const dest=distance(rex,target)<.12 ? goal : target;
    const delta=wrap(bearing(rex,dest)-rex.yaw);
    const turnRate=rex.rush ? .58 : (rex.crown?.turn??3.4);
    rex.yaw+=clamp(delta,dt*turnRate);
    const pace=rex.mode==='hunt'?(rex.stalking?3.25:7.65):rex.rush?7.85:
      rex.mode==='circle'?3.35:rex.active?(rex.crown?.speed??5.45)+(rex.hp<=52?1.15:0):
      rex.mode==='patrol'?1.85:rex.mode==='investigate'?2.95:4.35;
    const limp=rex.limp>0?.57+.24*Math.sin(rex.gait*Math.PI*2):1;
    const speed=pace*(rex.venom>0?.68:1)*limp*(rex.wind>0?.54:1);
    const stride=Math.min(distance(rex,dest),dt*speed*Math.max(0,Math.cos(delta)));
    const dir=bearing(rex,dest);
    const oldX=rex.x,oldZ=rex.z;
    move(rex,Math.sin(dir)*stride,-Math.cos(dir)*stride,bulk);
    // The run clip plants the left foot at phase 0 and right at 0.5.
    // Advance by actual ground travel, including sliding or venom slowdown.
    const travel=Math.hypot(rex.x-oldX,rex.z-oldZ);
    if(travel<=0){
      if(stride>0&&target===goal)plan.nextPlan=0;
      return;
    }
    rex.step-=travel;
    if(rex.step<=0) {
      rex.step+=2.5;rex.foot=-rex.foot;rex.shake=1;
      tactics?.stamp(rex,rex.hp<health);
      if(d<40)cue('stomp',rex);
    }
    rex.gait=(rex.foot>0?.5:0)+(2.5-rex.step)/5;
  }

  function tick(dt,keys) {
    if(state.result) return;
    for(const r of herd){
      r.pain=Math.max(0,r.pain-dt);
      r.shake*=Math.exp(-dt*7);
      if(!r.hp)r.fall+=dt;
    }
    state.heavy=Math.max(0,state.heavy-dt);
    state.buffer=Math.max(0,state.buffer-dt);
    state.recoil*=Math.exp(-dt*18);
    state.hit=Math.max(0,state.hit-dt);
    if(state.kills===territories.length) {
      state.fall+=dt;
      if(state.fall>=2.3) state.result='Hunt complete';
      return;
    }
    state.time+=dt;
    const held=k=>Number(keys.has(k));
    const aim=state.aim;
    const orient=state.hunter.weapon==='bow'&&(held('ShiftLeft')||held('ShiftRight'));
    aimTick(state,keys,dt,orient);
    const fire=!orient&&!aim.blocked&&!aim.release&&state.hunter.weapon==='bow'&&!state.hunter.draw&&(held('Space')||state.buffer>0)&&(!tactics||state.field.choice<0&&!state.field.building);
    const f=orient?0:held('ArrowUp')-held('ArrowDown'), s=held('KeyD')-held('KeyA');
    if(state.swap){
      state.swap=Math.max(0,state.swap-dt);
      if(!state.swap){
        state.type=state.next;inventory();
        if(!state.mag&&state.hunter.weapon==='bow')reload();
      }
    }else if(state.reload){
      state.reload=Math.max(0,state.reload-dt);
      if(!state.reload){
        const rounds=Math.min(capacity-state.mag,state.reserve);
        state.drums[state.type]+=rounds;state.stock[state.type]-=rounds;inventory();
      }
    }
    const firing=fire&&!state.reload&&!state.swap&&state.mag>0;
    const turn=held('ArrowRight')-held('ArrowLeft');
    if(!orient)p.yaw=wrap(p.yaw+dt*turn*(firing?1.36:2.68));
    const speed=kit.update(dt,keys,!!(f||s),firing||aim.active)*(aim.active?.48:1);
    if(state.result)return;
    const stride=dt*speed/Math.max(1,Math.hypot(f,s));
    const sin=Math.sin(p.yaw), cos=Math.cos(p.yaw);
    move(p,(sin*f+cos*s)*stride,(sin*s-cos*f)*stride,.42);
    if(state.giants.length){
      graze(state.giants,state.time);
      if(p.x< -54&&p.z>35)avoidHerd(p,state.giants,level.pasture);
    }
    state.moving=!!(f||s);
    if(state.moving) {
      const last=state.pace;
      state.pace+=stride*1.8;
      if(Math.floor(state.pace/Math.PI)!==Math.floor(last/Math.PI)){
        cue(state.crouched?'sneak':'step');
        if(tactics){
          const f=state.field;
          if(!f.noise||state.time-f.noise.t>.35||f.noise.radius<30)
            f.noise={x:p.x,z:p.z,t:state.time,radius:state.crouched?3.6:terrain.bank(p.x,p.z)<0?27:22};
        }
      }
    }
    tactics?.update(keys);bands?.tick();world?.tick();
    let near=4.6;
    state.near=-1;
    for(let i=0;i<plants.length;i++){
      const d=distance(p,plants[i]);
      if(d<near&&plants[i].ready<=state.time&&clear(p,plants[i])){
        near=d;state.near=i;
      }
    }
    kit.scan(near);
    if(state.result)return;
    for(const r of herd)r.visible=(!terrain||distance(p,r)<42)&&clear(p,r);
    const priority=r=>r.hp?distance(p,r)-(r.active?60:0)-(r.visible?20:0):r.fall<2.3?-100:Infinity;
    rex=state.rex=herd.length?herd.reduce((a,b)=>priority(a)<=priority(b)?a:b):null;
    state.visible=!!rex?.visible;
    state.shot=Math.max(-dt,state.shot-dt);
    if(aim.release){
      if(state.hunter.weapon==='bow'&&!state.hunter.draw&&!state.swap&&!state.reload&&state.mag&&state.shot<=0)shoot(aim.release);
      aim.release=null;
    }else if(firing&&state.shot<=0)shoot();
    flight(dt);
    for(const r of herd){
      if(!r.hp||state.result)continue;
      r.limp=Math.max(0,r.limp-dt);r.wind=Math.max(0,r.wind-dt);r.blind=Math.max(0,r.blind-dt);
      if(r.venom||r.burn||r.bleeding){
        damage(r,Math.min(dt,r.venom)*3+Math.min(dt,r.burn)*4+Math.min(dt,r.bleeding)*4);
        r.bleeding=Math.max(0,r.bleeding-dt);
        r.venom=Math.max(0,r.venom-dt);r.burn=Math.max(0,r.burn-dt);
        if(!r.hp)continue;
      }
      rex=r;plan=plans[r.id];pursue(dt);
    }
    journal?.tick(dt);
    state.visible=!!state.rex?.visible;
  }
  reset();
  return {state,roster,reset,tick,clear,action,plants,beds:kit.beds,signs:tactics?.signs};
}
