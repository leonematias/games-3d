import {bearing,distance,wrap} from './fieldcraft.js';

// Trailheads are safe retry positions [east, south, facing in radians from north].
const west=-Math.PI/2,east=Math.PI/2,south=Math.PI;
export const expedition=[
  {title:'Spot a Diplodocus',area:'Quiet Valley',kind:'Observe',observe:'giants',
    hint:'Walk through the stone arch. Keep a long-necked dinosaur in the center of your view for a moment.',
    start:[-88,104,0]},
  {title:'Find the river ford',area:'Quiet Valley',kind:'Explore',place:[0,22,10],
    hint:'Leave the valley on the eastern trail. Follow the sound of running water north to the wide crossing.',
    start:[-69,75,0]},
  {title:'Spot a Parasaurolophus',area:'Amber Grove',kind:'Observe',observe:'grazers',
    hint:'Take the western trail from the ford. Look for a herd with long, curved crests under the golden trees. Crouch with C to approach quietly.',
    start:[0,22,west]},
  {title:'Hunt the Stalker',area:'Amber Grove',kind:'Hunt',rex:0,
    hint:'Head north from the western herd and look for the green T. rex. Hold F to read a print. Watch your flanks and leave a retreat through the trees.',
    start:[-61,11,west]},
  {title:'Find the Triceratops family',area:'Amber Grove',kind:'Observe',observe:'trike',
    hint:'Follow the gold trees north to the nest. Look at the adult or calf from a distance. Back away when the mother lowers her horns.',
    start:[-82,-14,0]},
  {title:'Craft arrows from a plant',area:'Northern trail',kind:'Fieldcraft',task:'craft',
    hint:'Take the northeast trail beyond the nest. Press E beside yellow shaft reeds, venom lilies or an ember palm. Reeds also supply wood.',
    start:[-69,-55,east]},
  {title:'Reach Veil Falls',area:'Headwaters',kind:'Explore',place:[0,-96,10],
    hint:'Stay on the high northern trail. Follow the roar of water east to the cascade at the head of the river.',
    start:[-43,-58,1]},
  {title:'Drink from the river',area:'Veil Falls',kind:'Recovery',task:'drink',
    hint:'Step into shallow water and press E to drink. Water restores health over time. If bleeding, use H to bandage the wound.',
    start:[0,-94,south]},
  {title:'Hunt the Ancient',area:'Veil Falls',kind:'Hunt',rex:1,
    hint:'Search the river below the falls for a pale T. rex. Check both banks. Hide a spike pit around a bend and lure it with bait.',
    start:[0,-96,south]},
  {title:'Spot an Ankylosaurus',area:'Red Forks',kind:'Observe',observe:'club',
    hint:'Follow the high trail east from the falls, then south between pale forked trunks. Watch the armored dinosaur from beyond its tail’s reach.',
    start:[25,-75,2]},
  {title:'Arm a trap',area:'Red Forks',kind:'Fieldcraft',task:'trap',
    hint:'Face a dry trail. Hold T and press 2 for a vine tripwire, then press E and stand still. If you need wood, gather shaft reeds with E.',
    start:[82,-33,south]},
  {title:'Hunt the Butcher',area:'Red Forks',kind:'Hunt',rex:2,
    hint:'Head south through the pale trees toward the eastern herd. Lure the red T. rex over your trap. Sidestep its charge or brace with spear and Shift.',
    start:[82,-35,south]}
];

export const groveHunt=[{title:'Hunt the T. rex',area:'Original grove',kind:'Hunt',
  hint:'Hold Space to fire. Release it to sprint for cover. One bite is lethal.'}];

export function missions(s,clear,roster,cue){
  let index,observed,delay,baseline,ready;
  const targets=()=>expedition[index];
  function count(task){
    if(task==='craft')return s.crafted;
    if(task==='drink')return s.hunter.drinks;
    if(task==='trap')return s.field.armed;
  }
  function enable(){
    ready=false;
    const goal=targets();
    if(goal.rex!=null){
      const r=roster[goal.rex];
      // Someone who explored ahead should never have a rex materialize on them.
      if(distance(s.p,r)<14){
        const [x,z]=goal.rex===1?[0,-56]:[r.x,8];
        r.x=x;r.z=z;
      }
      s.herd.push(r);s.rex=r;
      s.field.discovered.add(r.crown);
    }
    s.mission.banner={index,done:false,at:s.time};
    cue('missionOpen');
  }
  function reset(checkpoint=0){
    index=checkpoint;observed=delay=0;
    s.mission={index,total:expedition.length,banner:null,progress:0};
    s.kills=expedition.slice(0,index).filter(m=>m.rex!=null).length;
    if(index){
      const [x,z,yaw]=targets().start;
      Object.assign(s.p,{x,z,yaw});
    }
    baseline=count(targets().task);
    s.field.discovered=new Set();
    // The first tick follows the cinematic and the user's audio gesture.
  }
  function visible(a){
    const d=distance(s.p,a);
    return d<=(targets().observe==='giants'?32:26)&&
      Math.abs(wrap(bearing(s.p,a)-s.p.yaw))<.48&&clear(s.p,a);
  }
  function achieved(goal,dt){
    if(goal.rex!=null)return !roster[goal.rex].hp;
    if(goal.task)return count(goal.task)>baseline;
    if(goal.place){
      const [x,z,radius]=goal.place;
      return Math.hypot(s.p.x-x,s.p.z-z)<radius;
    }
    const species=goal.observe;
    const inSight=species==='giants'?s.giants.some(visible):
      species==='grazers'?s.grazers.some(a=>a.band===0&&!a.dead&&visible(a)):
      s.fauna.some(a=>(a.kind===species||species==='trike'&&a.kind==='calf')&&visible(a));
    observed=inSight?observed+dt:0;
    s.mission.progress=Math.min(1,observed/.55);
    return observed>=.55;
  }
  function tick(dt){
    if(s.result||!targets())return;
    if(!s.mission.banner)enable();
    if(delay>0){
      delay-=dt;
      if(delay<=0)enable();
      return;
    }
    // Keep the opening cue readable even if an action was completed during
    // the previous strike-through. A kill always resolves before the end panel.
    ready ||= achieved(targets(),dt);
    if(!ready||targets().rex==null&&s.time-s.mission.banner.at<1.25)return;
    s.mission.banner={index,done:true,at:s.time};
    s.mission.index=++index;
    observed=s.mission.progress=0;
    cue('missionWon');
    delay=1.85;
    if(targets())baseline=count(targets().task);
  }
  return {reset,tick};
}
