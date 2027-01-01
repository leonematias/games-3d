import {bearing,distance,notice,wrap} from './fieldcraft.js';

export const tools={
  spear:{name:'Spear',key:'Digit4',alias:'KeyQ',capacity:2,wood:2,cost:24,windup:.43,cycle:1.24,speed:37,range:34,damage:28},
  axe:{name:'Axe',key:'Digit5',alias:'KeyG',capacity:3,wood:1,cost:14,windup:.19,cycle:.74,speed:29,range:21,damage:16},
  knife:{name:'Knife',key:'Digit6',alias:'KeyV',cost:9,windup:.11,cycle:.44,speed:42,range:2.35,damage:8}
};
export const braceTime=1.45;
const sites={
  fruit:[[-85,89],[-72,61],[-36,80],[4,54],[-36,14],[-88,6],[-67,-13],[36,15],[89,3],[66,-12],[-6,-18],[5,-54]],
  herb:[[-91,91],[-60,57],[-25,78],[-6,26],[-54,6],[-78,-22],[-44,-15],[54,6],[79,-23],[44,-16],[6,-32],[-6,-62]],
  briar:[[-56,13],[-86,-7],[-58,-13],[56,13],[86,-7],[57,-14],[-6,-48],[6,-68]]
};
const water={kind:'water'};
const grove={fruit:[[6,10],[-13,-8]],herb:[[-5,18],[12,-22]],briar:[[9,-5]]};
export function hunter(s,terrain,clear,cue,move){
  const {p}=s;
  const beds=Object.entries(terrain?sites:grove).flatMap(([kind,list])=>
    list.map(([x,z])=>({x,z,kind,ready:0})));
  const thorns=beds.filter(a=>a.kind==='briar');
  let h;
  function reset(){
    for(const a of beds){a.ready=0;a.stung=0;}
    h=s.hunter={weapon:'bow',hp:100,stamina:100,winded:false,bleed:0,hurt:0,
      wraps:1,drinks:0,water:0,spear:2,axe:3,wood:3,drops:[],throws:0,braced:0,
      attack:0,recovery:0,draw:0,work:0,guard:false,focus:null};
  }
  function hurt(amount){
    h.hp=Math.max(0,h.hp-amount);h.hurt=.52;h.water=0;
    h.bleed=8;cue('wound');
    notice(s,'Bleeding · H bandage');
    if(!h.hp)s.result='Lost to wounds';
  }
  function useWrap(){
    if(!h.wraps)return notice(s,'Cut blue herbs with the knife');
    if(h.hp===100&&!h.bleed)return notice(s,'Already healthy');
    h.wraps--;h.bleed=0;h.hp=Math.min(100,h.hp+34);cue('bind');
    notice(s,'Wound dressed · '+Math.ceil(h.hp)+' health');
  }
  function focus(near){
    let nearest=Math.min(3.4,near);
    h.focus=null;
    for(const a of h.drops){
      if(h[a.tool]>=tools[a.tool].capacity)continue;
      const r=s.herd.find(r=>r.id===a.target);
      if(r&&(r.hp||r.fall<1))continue;
      const d=distance(p,r||a);
      if(d<(r?5:3.6)&&clear(p,r||a)){h.focus=a;return;}
    }
    if(s.field?.food)return;
    for(const a of beds){
      if(a.ready>s.time)continue;
      const d=distance(p,a);
      if(d<nearest&&clear(p,a)){h.focus=a;nearest=d;}
    }
    // Pickups must not steal E from plants, bait, traps or water.
    if(s.near<0&&!h.focus&&!h.water&&terrain&&terrain.bank(p.x,p.z)<.65)h.focus=water;
    if(s.near<0&&!h.focus&&!s.field?.preview&&!s.field?.building){
      for(const a of s.arrowsDown){
        const r=a.target===undefined?null:s.herd.find(r=>r.id===a.target);
        if(r&&(r.hp||r.fall<1))continue;
        const d=distance(p,r||a);
        if(d<(r?4.5:3)&&clear(p,r||a)){h.focus=a;break;}
      }
    }
  }
  function gather(a){
    if(a.tool){
      if(h[a.tool]>=tools[a.tool].capacity)return notice(s,'Already carrying the limit');
      h[a.tool]++;h.drops.splice(h.drops.indexOf(a),1);notice(s,'Recovered '+a.tool);
    }else if(a.kind==='water'){
      if(h.water)return;
      h.drinks++;h.water=6;h.stamina=100;h.winded=false;notice(s,'Drinking · Restoring health');
    }else{
      const knife=h.weapon==='knife';
      if(a.kind==='briar'&&!knife)return notice(s,'Thorns · Equip the knife to cut');
      if(a.kind==='fruit'){
        h.hp=Math.min(100,h.hp+16);h.stamina=100;h.winded=false;notice(s,'Fruit · +16 health · Full stamina');
      }else{
        h.wraps+=knife&&a.kind==='herb'?2:1;
        notice(s,(knife&&a.kind==='herb'?'+2 bandages':'+1 bandage')+' · H to use');
      }
      a.ready=s.time+55;
    }
    if(s.field&&!a.tool&&a.kind!=='water')s.field.noise={...p,t:s.time,radius:h.weapon==='knife'?10:16};
    h.focus=null;h.work=.53;cue(a.kind==='water'?'drink':'craft');
  }
  function action(code){
    const f=s.field;
    const next=/^Digit[123]$/.test(code)?'bow':Object.keys(tools).find(k=>tools[k].key===code||tools[k].alias===code);
    if(f?.building||f?.choice>=0){
      if(!next)return code==='KeyR';
      // Drawing a weapon cancels placement before any materials are spent.
      f.building=f.preview=null;f.choice=-1;
    }
    if(h.attack&&/^(Key[ETB])$/.test(code))return true;
    if(code==='KeyH'){useWrap();return true;}
    if(code==='KeyE'&&h.focus&&h.focus.kind!=='arrow'){gather(h.focus);return true;}
    if(next&&next!==h.weapon){
      if(h.attack)return true;
      h.recovery=0;
      s.swap=s.reload=0;h.weapon=next;h.draw=.26;h.braced=0;cue('swap');
    }
    if(h.weapon==='bow')return false;
    const tool=tools[h.weapon];
    if(code==='KeyR'){
      if(!tool.wood)return true;
      if(h[h.weapon]>=tool.capacity)notice(s,'Pack full');
      else if((f||h).wood<tool.wood)notice(s,'Collect wood from shaft reeds');
      else if(!h.work&&!h.attack&&!h.recovery&&!h.braced){
        (f||h).wood-=tool.wood;h[h.weapon]++;h.work=.75;cue('craft');notice(s,'Crafted '+h.weapon);
      }
      return true;
    }
    return false;
  }
  function drop(b,r){
    if(!b.tool||b.tool==='knife')return;
    h.drops.push({x:b.x,z:b.z,yaw:b.yaw,tool:b.tool,target:r?.id,id:b.id});
    if(h.drops.length>16)h.drops.shift();
  }
  function spend(amount){
    h.stamina=Math.max(0,h.stamina-amount);
    if(!h.stamina)h.winded=true;
  }
  function update(dt,keys,moving,firing){
    h.hurt=Math.max(0,h.hurt-dt);
    if(h.bleed){h.hp=Math.max(0,h.hp-Math.min(h.bleed,dt)*2);h.bleed=Math.max(0,h.bleed-dt);}
    if(!h.hp){s.result='Lost to wounds';return 0;}
    if(h.water){h.hp=Math.min(100,h.hp+Math.min(h.water,dt)*4);h.water=Math.max(0,h.water-dt);}
    h.work=Math.max(0,h.work-dt);h.draw=Math.max(0,h.draw-dt);
    h.recovery=Math.max(0,h.recovery-dt);
    const tool=tools[h.weapon];
    const free=!s.field?.building&&!(s.field?.choice>=0)&&!h.work&&!h.draw;
    const guard=keys.has('ShiftLeft')||keys.has('ShiftRight');
    const brace=free&&guard&&h.weapon==='spear'&&!moving&&!s.crouched&&h.spear;
    if(!brace)h.braced=0;
    if(!guard)h.guard=false;
    if(h.attack){
      h.attack=Math.max(0,h.attack-dt);
      if(!h.attack){
        h.recovery=tool.cycle-tool.windup;
        if(tool.capacity)h[h.weapon]--;
        s.bolts.push({x:p.x,z:p.z,fromX:p.x,fromZ:p.z,yaw:p.yaw,tool:h.weapon,
          travel:0,id:++h.throws});
        if(s.field)s.field.noise={x:p.x,z:p.z,t:s.time,radius:tool.capacity?13:6};
        cue(h.weapon==='axe'?'whirl':'swish');
      }
    }else if(free&&!h.recovery&&tool){
      if(brace&&!h.guard&&h.stamina>=24){
        spend(24);h.guard=true;h.braced=braceTime;cue('plant');
      }else if(!h.braced&&!s.aim?.blocked&&keys.has('Space')){
        if(tool.capacity&&!h[h.weapon])notice(s,'Empty · R craft or E recover',.5);
        else if(h.stamina>=tool.cost){spend(tool.cost);h.attack=tool.windup;}
        else notice(s,'Catch your breath',.4);
      }
    }
    h.braced=Math.max(0,h.braced-dt);
    const slower=h.attack||firing||h.work;
    const sprint=moving&&!s.crouched&&!slower&&!h.winded;
    if(s.aim?.active)spend(dt*(s.aim.draw?12:5)*(s.crouched?.8:1));
    else if(sprint)spend(dt*6.3);
    else if(!h.attack&&!h.recovery&&!h.braced){
      h.stamina=Math.min(100,h.stamina+dt*(h.bleed?.55:1)*(moving?12:23));
      if(h.stamina>=36)h.winded=false;
    }
    return s.crouched?2.35:slower?3.15:sprint?8.2:4.45;
  }
  function scan(near){
    focus(near);
    for(const a of thorns){
      if(a.ready>s.time||a.stung&&s.time-a.stung<4)continue;
      if(distance(p,a)<.87){a.stung=s.time;hurt(14);}
    }
  }
  function repel(r,wild=false){
    if(!h.braced||h.braced>braceTime-.18||Math.abs(wrap(bearing(p,r)-p.yaw))>.52)return null;
    h.spear--;h.braced=0;h.recovery=.83;s.recoil=.08;
    const b={x:p.x,z:p.z,yaw:p.yaw,tool:'spear',id:++h.throws};
    drop(b,wild?null:r);cue('plant');notice(s,'Charge stopped · 38 damage');
    return b;
  }
  function sweep(r,dt,d,angle){
    if(r.swing){
      r.swing=Math.max(0,r.swing-dt);
      if(!r.swing&&r.visible&&d<6.8&&Math.abs(angle)>1.44){
        hurt(32);
        const yaw=bearing(r,p);
        for(let i=0;i<9;i++)move(p,.23*Math.sin(yaw),-.23*Math.cos(yaw),.42);
      }
      return true;
    }
    if(!r.rush&&r.visible&&d<6.1&&Math.abs(angle)>2&&r.mode==='run'&&s.time>r.tailAt){
      r.swing=.55;r.tailAt=s.time+4;cue('swish');return true;
    }
    return false;
  }
  return {reset,hurt,action,drop,update,scan,repel,sweep,beds};
}
