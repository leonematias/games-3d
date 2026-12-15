import {carapace} from './carapace.js';
import {creatureVoice} from '../../last-orbit/reaver-voice.js';

// The Reaver's two vocal folds and resonant throat, with different mouth
// shapes and rhythms. Each row is approach, pain, then death.
const cast={
  small:[ // skitter — chirping mandibles, sharp peep, sputtering trill
    [.48,[313,495,392,581],[1630,2380,1450],.16,[9,17],.22],
    [.19,[621,983,405],[2150,3120,1550],.24,[21,8],.19],
    [.52,[565,768,280,102],[2030,1270,490],.41,[17,4],.29]],
  medium:[ // obsidian — a double bark and a descending howl
    [.75,[108,205,96,182,89],[438,865,510],.24,[3,2],.31],
    [.29,[217,434,164],[840,1530,720],.28,null,.23],
    [.94,[230,315,292,97,52],[1230,885,260],.26,[6,2],.37]],
  spitter:[ // wet, fluttering valves opening into a hiss
    [.79,[144,193,248,174],[1400,2430,1930],.89,[19,6],.3],
    [.35,[362,225,473,224],[2120,900,1720],.68,[24,15],.24],
    [1.04,[219,123,172,54,39],[1810,450,920,260],.74,[11,28,4],.38]],
  large:[ // heavy plates knocking against a short, low bellow
    [1.01,[63,92,105,60],[205,554,297],.24,[7,4],.4],
    [.43,[99,185,81,62],[620,1080,330],.42,[13,6],.29],
    [1.25,[97,146,84,57,35],[455,825,130],.34,[6,3,9],.47]],
  worm:[ // an accelerating drill, a whistle, then a long air leak
    [1.18,[58,94,172,241],[265,796,1650],.49,[8,32],.42],
    [.37,[404,266,529,382],[1080,2240,1610],.19,[5,10],.26],
    [1.47,[245,319,208,82,46],[2010,1140,320],.67,[27,9,2],.45]],
  boss:[ // deep chest rumble, harsh grunt, two collapsing breaths
    [1.69,[36,54,76,58,35],[179,385,248],.14,[2,4],.56],
    [.61,[85,154,111,47],[306,902,280],.37,[4,8],.34],
    [2.16,[80,137,91,46,66,28],[694,955,217,413,126],.29,[1,2],.65]]
};
const actions=['near','hurt','death'];
export const calls={};
for(const [type,rows] of Object.entries(cast)){
  rows.forEach(([duration,pitch,throat,grit,pulse,level],i)=>{
    calls[type+'-'+actions[i]]={texture:carapace,duration,pitch,throat,grit,pulse,level,attack:i===0?.075:.009};
  });
}

for(const [kind,base,pitch] of [['ram','large',.72],['carrier','large',1.53],['siege','spitter',.63],['hatch','small',1.58]]){
  for(const action of actions){
    const src=calls[base+'-'+action];
    calls[kind+'-'+action]={...src,pitch:src.pitch.map(f=>f*pitch),throat:src.throat.map(f=>f*pitch),duration:src.duration/Math.sqrt(pitch)};
  }
}

export function bugVoices({mix,music,player,camera,state}){
  const voice=creatureVoice(music.music.context,calls,7,mix.creatures);
  voice.warm();
  const last=new Map();
  function update(e,listener=player,now=state.time){
    const p=e.root.position,dx=p.x-listener.x,dz=p.z-listener.z;
    const distance=Math.hypot(dx,dz,p.y-listener.y);
    let action;
    if(e.hp<=0)action='death';
    else if(e.hp<e.voiceHp&&now>=e.nextCry){
      e.nextCry=now+(e.type==='boss'?1.05:.48);
      action='hurt';
    }else if(!e.called&&!e.rise&&distance<(e.type==='boss'?29:e.type==='large'?22:16)){
      e.called=true;action='near';
    }
    e.voiceHp=e.hp;
    if(!action)return;
    const key=calls[e.role+'-'+action]?e.role+'-'+action:e.type+'-'+action;
    // Group simultaneous kills of one species. A burst or a flame tick
    // should never bury a different creature's warning or the squad radio.
    if(now-(last.get(key)??-1)<(action==='near'?.24:.09))return;
    last.set(key,now);
    const yaw=camera.rotation.y;
    const pan=(dx*Math.cos(yaw)-dz*Math.sin(yaw))/Math.max(1,distance);
    voice.play(key,pan,Math.min(1,12/Math.max(1,distance)));
  }
  return {update,skitter:()=>voice.play('small-near',0,1.28),mute:voice.mute,clear(){voice.stop();last.clear();}};
}
