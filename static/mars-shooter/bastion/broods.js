import {MathUtils} from 'three';

const names={ram:'Rammer',siege:'Siege Beetle',carrier:'Brood Carrier',titan:'Titan',hatch:'Hatchling'};

// Each role layer is bound to the host's bones. Clear the previous role
// and any residual pressure or jaw motion when the host returns to play.
export function specialize(e,kind){
  e.species??=e.name;e.name=names[kind]||e.species;e.role=kind;
  if(!['boss','worm','large','spitter'].includes(e.type))return;
  e.flexing??=e.model.children.filter(n=>n.morphTargetInfluences?.length);
  for(const skin of e.flexing)skin.morphTargetInfluences[0]=0;
  if(e.type==='boss'){
    e.mantle??=e.model.getObjectByName('Chitin_mantle');
    e.flanks??=e.model.getObjectByName('Chitin_flanks');
    e.mantle.visible=e.flanks.visible=true;
    return;
  }
  if(e.type==='worm'){
    e.coils??=Array.from({length:4},(_,i)=>e.model.getObjectByName('Chitin_coil'+i));
    return;
  }
  if(e.growth)e.growth.visible=false;
  e.growth=kind?e.model.getObjectByName('Chitin_'+kind):null;
  if(e.growth)e.growth.visible=true;
}

// A short intake before a spit, then a rapid collapse. No gameplay timers
// are driven by the mesh. Each pooled actor has independent morph weights.
export function poseBrood(e,time){
  if(!e.flexing)return;
  const breath=.11+.09*Math.sin(time*4.6+e.index*1.7);
  const strike=MathUtils.smoothstep((e.strikeUntil??0)-time,0,.39);
  const ready=e.cooldown>=0?1-MathUtils.smoothstep(e.cooldown,0,.65):0;
  if(e.type==='worm'){
    const phase=7*time+e.index;
    const bite=Math.max(strike,.43+.26*Math.sin(phase),e.stage==='dig'?1-MathUtils.smoothstep(e.dig,0,.6):0);
    for(const skin of e.flexing)skin.morphTargetInfluences[0]=bite;
    e.coils.forEach((skin,i)=>{skin.morphTargetInfluences[0]=.5+.5*Math.sin(phase-i*Math.PI/2);});
    return;
  }
  if(e.type==='boss'){
    const fraction=e.hp/e.maxHp;
    e.mantle.visible=fraction>2/3;
    e.flanks.visible=fraction>1/3;
    const roar=Math.max(strike,ready*.73,.27+.14*Math.sin(time*2.7));
    for(const skin of e.flexing)skin.morphTargetInfluences[0]=roar;
    return;
  }
  const pressure=e.type==='spitter'?Math.max(strike,ready):ready*(1-strike);
  const rest=e.type==='large'?(breath+.32)*(1-strike):breath;
  for(const skin of e.flexing)skin.morphTargetInfluences[0]=rest+(1-rest)*pressure;
}
