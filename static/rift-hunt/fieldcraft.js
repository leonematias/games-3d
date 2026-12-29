import {crowns} from './crowns.js';

// Coordinates are in metres. Wind follows the advancing gust fronts in light.js.
export const historySize=144;
export const windYaw=Math.atan2(2,-1);
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const bearing=(a,b)=>Math.atan2(b.x-a.x,a.z-b.z);
export const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
export const gear=[
  {name:'Meat bait',cost:1,build:.42,radius:.4,description:'Draw a rex along this trail'},
  {name:'Spike pit',cost:3,build:2.1,radius:1.55,hold:6,damage:24,description:'Wound and pin for 6 s'},
  {name:'Vine tripwire',cost:1,build:.83,radius:1.44,hold:3,damage:4,description:'Trip a passing rex for 3 s'},
  {name:'Swinging log',cost:2,build:1.7,radius:1.82,hold:2.5,damage:32,description:'Heavy impact and knockback'},
  {name:'Stake wall',cost:2,build:1.34,radius:1.76,hold:4.2,damage:12,description:'Stop one charge for 4 s'},
  {name:'Fire trap',cost:2,build:1.2,radius:1.43,hold:2,damage:6,description:'Ignite and repel a rex'},
  {name:'Bone alarm',cost:1,build:.65,radius:1.5,hold:0,damage:0,description:'Rattle when a rex passes'}
];
export function notice(s,msg,seconds=2){
  s.message=msg.toUpperCase();s.until=s.time+seconds;
}
export function direction(angle){
  return ['ahead','ahead right','right','back right','behind','back left','left','ahead left']
    [(Math.round(wrap(angle)*4/Math.PI)+8)%8];
}

export function fieldcraft(s,land,level,clear,cue){
  const {p}=s,signs=[],remains=[];
  // Old approach trails lead into each hunting ground. Actual movement adds
  // time-stamped tracks, even when no actor or particle is being drawn.
  for(const {approach,crown} of level.territories){
    let foot=1;
    for(let i=1;i<approach.length;i++){
      const [x,z]=approach[i-1],[u,v]=approach[i];
      const yaw=Math.atan2(u-x,z-v),steps=Math.ceil(Math.hypot(u-x,v-z)/2.7);
      for(let j=0;j<steps;j++){
        const px=x+(u-x)*j/steps,pz=z+(v-z)*j/steps;
        foot=-foot;
        signs.push({x:px+.41*foot*Math.cos(yaw),z:pz+.41*foot*Math.sin(yaw),yaw,
          kind:'print',crown:crowns[crown],t:-Infinity});
      }
      if(i<=3){
        const offset=land.bank(x,z)<4?-1.45:1.7;
        const a={x:x+offset*Math.cos(yaw),z:z+offset*Math.sin(yaw),yaw,kind:['','carcass','branch','dung'][i]};
        signs.push(a);
        if(i===1)remains.push(a);
      }
    }
  }
  function reset(){
    s.field={meat:3,wood:5,choice:-1,preview:null,building:null,placed:[],armed:0,trail:[],
      close:null,food:null,sign:null,inspect:false,noise:null,nextBlood:0,reading:'',triggered:0};
    s.crouched=false;
    for(const a of remains)a.ready=0;
  }
  function stamp(r,wounded){
    const u=Math.sin(r.yaw),v=Math.cos(r.yaw),side=r.foot*.45;
    const x=r.x+1.26*u+side*v,z=r.z-1.26*v+side*u;
    if(land.ground(x,z)<.011&&Math.abs(x-land.river(z))<5.4)return;
    const a={x,z,t:s.time,yaw:r.yaw+.095*r.foot,blood:wounded,kind:'print',crown:r.crown};
    addTrack(a);
  }
  function addTrack(a){
    const trail=s.field.trail;
    if(trail.length===historySize)trail.shift();
    trail.push(a);
  }
  function aim(){
    const f=s.field,type=f.choice;
    if(type<0)return null;
    const {radius,cost}=gear[type],reach=type?4.4:1.8;
    const x=p.x+reach*Math.sin(p.yaw),z=p.z-reach*Math.cos(p.yaw);
    const site={x,z,yaw:p.yaw,type};
    site.issue=(!type?!f.meat:f.wood<cost)?(type?'Gather wood at reed beds':'Find a carcass for bait'):
      f.placed.filter(a=>!a.spent).length>=10?'Recover an unused trap':
      !clear(p,site,.37)||land.gap(x,z)<Math.max(1.42,radius+.25)?'Find an open trail':
      land.bank(x,z)<radius?'Find dry ground':
      level.pasture.some(([u,v])=>Math.hypot(x-u,z-v)<radius+1.3)?'Tree in the way':
      f.placed.some(a=>!a.spent&&distance(site,a)<radius+gear[a.type].radius+.15)?'Move farther apart':
      s.herd.some(r=>r.hp&&distance(site,r)<radius+3)?'Too close to a rex':'';
    return site;
  }
  function action(code,trap){
    const f=s.field;
    if(code==='KeyC'){s.crouched=!s.crouched;return true;}
    if(code==='KeyX'){
      if(f.choice>=0||f.building){f.choice=-1;f.preview=f.building=null;}
      else if(f.close){
        const a=f.close;
        f.placed.splice(f.placed.indexOf(a),1);f.close=null;
        if(a.type)f.wood+=gear[a.type].cost;else f.meat++;
        notice(s,'Recovered '+gear[a.type].name);cue('craft');
      }
      return true;
    }
    if(f.building)return true;
    if(code==='KeyB'||code==='KeyT'){
      f.choice=code==='KeyB'?0:trap??(Math.max(0,f.choice)%6+1);
      f.preview=aim();return true;
    }
    if(code!=='KeyE')return false;
    if(f.choice>=0){
      const a=aim();
      if(a.issue||s.reload||s.swap){notice(s,a.issue||'Wait for the bow');return true;}
      f.building={...a,start:s.time};f.choice=-1;f.preview=null;
      cue('craft');return true;
    }
    if(f.food&&f.food.ready<=s.time){
      f.noise={...p,t:s.time,radius:17};
      if(f.food.kind==='compy'||f.food.kind==='raptor'){
        f.food.ready=Infinity;f.food=null;f.meat++;f.wood++;cue('craft');notice(s,'+1 meat bait · +1 wood');return true;
      }
      f.food.ready=s.time+75;f.food=null;f.meat+=2;cue('craft');notice(s,'+2 meat bait');return true;
    }
    return false;
  }
  function read(f){
    let best=Infinity,sign=null;
    const consider=a=>{
      if(a.kind==='smear'||a.crown&&f.discovered&&!f.discovered.has(a.crown))return;
      const d=distance(p,a);
      if(d>9||d<.38||s.time-a.t>60&&Number.isFinite(a.t))return;
      const angle=Math.abs(wrap(bearing(p,a)-p.yaw));
      const score=Math.abs(3-d)+angle*6+(a.t===-Infinity?1.5:0);
      if(angle<.79&&score<best&&clear(p,a)){sign=a;best=score;}
    };
    for(const a of f.trail)consider(a);
    for(const a of signs)consider(a);
    f.sign=sign;
    if(!sign){f.reading='Look for three-toed prints';return;}
    const age=s.time-sign.t;
    const kind=sign.kind==='print'?((age<10?'Fresh':age<30?'Recent':'Old')+
      (sign.blood?' blood trail':' rex tracks')):
      ({raptor:'Raptor blood',branch:'Snapped limb',dung:'Rex droppings',carcass:'Feeding site'})[sign.kind];
    f.reading=kind+' · trail '+direction(sign.yaw-p.yaw)+(sign.crown?' · '+sign.crown.name:'');
  }
  function update(keys){
    const f=s.field;
    // Fresh drops survive a bandage, but wading washes away new ones.
    if(s.hunter.bleed&&s.time>=f.nextBlood){
      f.nextBlood=s.time+.62;
      if(land.bank(p.x,p.z)>0)addTrack({x:p.x,z:p.z,t:s.time,blood:true,kind:'smear'});
    }
    f.inspect=keys.has('KeyF')&&!keys.has('Space')&&!f.building&&f.choice<0;
    if(f.building){
      const a=f.building,g=gear[a.type];
      if(s.moving||keys.has('Space')){
        f.building=null;notice(s,'Placement cancelled',1);
      }else if(s.time-a.start>=g.build){
        if(a.type){f.wood-=g.cost;f.armed++;}else f.meat--;
        f.placed.push(a);f.building=null;
        notice(s,g.name+(a.type?' armed':' set'));
        if(a.type)f.noise={x:p.x,z:p.z,t:s.time,radius:13};
      }
    }
    f.preview=aim();
    f.close=null;
    for(let i=f.placed.length-1;i>=0;i--){
      const a=f.placed[i];
      if(a.spent){if(s.time-a.spent>7)f.placed.splice(i,1);continue;}
      if(distance(p,a)<4.8&&(!f.close||distance(p,a)<distance(p,f.close))&&clear(p,a))f.close=a;
    }
    f.food=remains.find(a=>a.ready<=s.time&&distance(p,a)<4.2&&clear(p,a))||
      s.fauna.find(a=>(a.kind==='compy'||a.kind==='raptor')&&a.dead&&!a.ready&&s.time-a.dead>1&&distance(p,a)<3&&clear(p,a))||
      s.grazers.find(a=>a.dead&&!a.ready&&s.time-a.dead>1&&distance(p,a)<4.2&&clear(p,a));
    if(!f.scanAt||s.time>=f.scanAt||f.inspect&&!f.wasReading){
      read(f);f.scanAt=s.time+(f.inspect?.05:.14);
    }
    f.wasReading=f.inspect;
  }
  return {reset,action,stamp,update,signs};
}
