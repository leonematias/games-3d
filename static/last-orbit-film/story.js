import {lines as approach} from '../last-orbit/lines.js';

// A shot starts where the previous shot left Kestrel, unless it supplies
// a new starting mark. Coordinates are feet positions in the original sets.
const shot = (duration, view, to, lines = [], action = {}) => ({duration, view, to, lines, ...action});

export const cast = {
  K: {name: 'Kestrel · Rescue pilot', voice: 'sarah'},
  C: {name: 'Mission Control', voice: 'eric'},
  H: {name: 'Hale · Engineer', voice: 'harry'},
  A: {name: 'Amina · School radio', voice: 'laura'},
  S: {name: 'Dr. Sen · Ore lock', voice: 'lily'},
  X: {name: 'Control · Echo behind glass', voice: 'eric'},
  Y: {name: 'Amina · Echo', voice: 'laura'},
  E: {name: 'Hale · Echo in the hull', voice: 'harry'},
};

const reels = [
  {name: 'Approach', set: 'approach', duration: 48},
  {name: 'The open door', set: 'hold', start: [0,0,33], shots: [
    shot(15,'wide',[0,0,28],[[1.0,'K','Meridian, this is Kestrel. I’m aboard. If you opened the dock, flash the gallery lights.','softly'],[10.0,'K','Twice. Whoever you are, I see you.','relieved']]),
    shot(13,'profile',[0,0,25],[[1.0,'C','I’ve got your camera. If I order you back, will you listen?','concerned'],[8.0,'K','I did last time. We left people behind.','quietly']]),
    shot(14,'window',[0,0,25],[[1.0,'K','Two cups. A drawing of Saturn. Somebody gave it wings.','hushed'],[7.0,'C','I’ve got a school radio on a local channel. Listen.','intent']]),
    shot(16,'trail',[0,0,16],[[1.0,'H','Kestrel, it’s Hale. Easy with those boots. They hunt by sound.','softly'],[7.0,'K','Hale, where are you now?','intent'],[11.0,'A','You can hear us?','astonished']]),
    shot(13,'close',[0,0,15],[[1.0,'H','Lifeboat Two. No power to the launch clamp. We’re stuck.','softly'],[7.35,'A','I’m Amina. I used the school radio. Was that okay?','nervous']]),
    shot(14,'profile',[0,0,11],[[0.4,'K','Perfect. Did you draw the flying planet?','warmly'],[5.0,'A','Look on the back!','excited'],[8.0,'H','I’ve got thirty-one children here. I’m the only adult.','softly']]),
    shot(14,'trail',[0,0,8],[[1.0,'C','The other boats got away. Thirty-nine still aboard, counting your thirty-two.','measured'],[9.0,'K','Seven missing. Who else was here?','alarmed']],{effect:[7,'breach']}),
    shot(15,'close',[0,0,5],[[2.0,'H','Doctor Sen gave Amina her seat. Went back for six miners in the ore lock.','quietly'],[10.0,'K','Control, keep listening for Sen. I’ll get the kids out.','intent']]),
    shot(14,'lead',[0,0,2],[[1.0,'C','Stop. There’s someone behind that door.','urgent'],[6.0,'A','Shh. By the pipe.','whispers']]),
    shot(14,'trail',[0,2,-4],[[1.0,'K','Hale, are you playing that recording?','softly'],[8.0,'H','No. My beacon died right after that call.','uneasy']],{effect:[5,'latch']}),
  ]},
  {name: 'Three relays', set: 'hold', start: [0,2,-4], shots: [
    shot(16,'wide',[-5,4,-8],[[1.0,'K','I see three relays. How do I free your clamp?','quietly'],[7.0,'H','Reset all three. That’ll bring gravity back too.','intent'],[11.5,'A','I’m at the window. I see your light!','excited']],{floating:true}),
    shot(14,'trail',[-14,6,-12],[[1.0,'C','Stay low. Let the crane go past.','measured'],[9.0,'A','There’s another light behind you.','uncertain']],{floating:true}),
    shot(12,'close',[-14,6,-12],[[1.0,'K','Amina, is that other light still there?','quietly'],[6.0,'A','It just blinked.','terrified']],{floating:true,effect:[8,'relay'],stage:[9,1]}),
    shot(14,'creature',[-11,8,-16],[[6.0,'K','Control. Something just let go of the ceiling.','quietly'],[10.0,'C','Kill your light. Now.','urgent']],{floating:true,enemy:[[1,26,-23],[0,23,-20]],effect:[4,'call']}),
    shot(15,'wide',[-2,22,-29],[[1.0,'C','It’s looking right past you. Don’t move.','hushed'],[8.0,'K','It’s following the sound of my breathing.','whispers']],{floating:true,enemy:[[0,23,-20],[2,24,-27]]}),
    shot(13,'close',[-1,25,-31],[[2.0,'H','Drop the container. Give it something louder to chase.','quietly']],{floating:true,effect:[9,'relay'],stage:[9,2]}),
    shot(14,'creature',[6,17,-40],[[7.0,'K','It went after the container. I’m across.','urgent']],{floating:true,enemy:[[2,24,-27],[4,2,-32]],pounce:true,effect:[4,'impact']}),
    shot(15,'profile',[14,8,-48],[[1.0,'C','When the floor comes back, all that freight comes with it.','measured'],[8.0,'H','Amina, get everybody’s feet off the floor.','urgent'],[12.0,'A','Feet up!','calls out']],{floating:true}),
    shot(14,'wide',[7,0,-51],[[1.0,'K','Last relay. Brace, Hale.','urgent'],[10.0,'A','Again!','laughs']],{effect:[6,'relay'],stage:[6,3]}),
    shot(15,'trail',[0,0,-57],[[2.0,'H','Clamp’s free! Amina, read me the first line on that engine checklist.','relieved'],[9.0,'A','Open the intake.','reading aloud']],{enemy:[[-4,1,-36],[-1,1,-44]]}),
  ]},
  {name: 'The second pulse', set: 'medical', start: [0,0,4], shots: [
    shot(14,'trail',[0,0,-8],[[0.45,'C','Stop! Power’s back in Medical. There’s a warning on the water supply.','urgent'],[8.0,'K','Hale, keep that intake closed. I’ll check the records.','urgent']]),
    shot(15,'profile',[1.7,0,-15],[[1.0,'H','That water cools our engine. We need it to fly.','quietly'],[6.0,'K','Bed six. A man drank from the tap and collapsed. Listen.','uneasy']]),
    shot(14,'close',[1.7,0,-15],[[2.0,'K','His heart stopped. Something in the water kept beating.','softly'],[9.0,'C','Hear that? It sounds like a voice.','uneasy']]),
    shot(14,'wide',[3,0,-24],[[2.0,'H','Amina? Where’d you get that cup?','softly'],[9.0,'K','Hale, don’t let her drink it.','softly']]),
    shot(15,'creature',[4,0,-27],[[1.0,'A','I hear it too. In our pipes.','whispers'],[6.0,'K','In the reflection. Right behind me.','tense'],[11.0,'K','It’s coming!','shouts']],{enemy:[[3,11,-25],[2,8.5,-34]],effect:[3,'call']}),
    shot(14,'trail',[2,7.4,-31],[[1.0,'C','You’re boxed in. Can you get through that glass?','measured'],[9.0,'K','I’ve got one shot at this.','strained']],{floating:true,stage:[2,1],effect:[2,'latch']}),
    shot(14,'trail',[0,7.4,-37],[[7.0,'C','Kestrel?','measured'],[10.0,'K','Through. Keep talking.','quietly']],{floating:true,shatter:5,enemy:[[2,8.5,-35],[4,9,-42]],effect:[5,'breach']}),
    shot(14,'close',[.9,7.2,-43],[[1.0,'K','Sen opened the dock from the ore lock. She was alive when I landed!','relieved'],[8.0,'C','And that pulse in the water matches Hale’s distress call.','grave']],{floating:true,stage:[9,2],effect:[9,'relay']}),
    shot(14,'profile',[0,0,-35],[[3.0,'C','The creatures use the pipes to copy us.','hushed'],[8.0,'H','We’re on emergency air until that engine starts. What now?','urgent']]),
    shot(14,'return',[0,0,-25],[[1.0,'K','There’s a clean reserve. First I’ll close the three greenhouse valves.','intent'],[8.0,'H','Amina. Did you drink any?','frightened']]),
  ]},
  {name: 'Keep the water quiet', set: 'garden', start: [0,0,-4], shots: [
    shot(15,'aisle',[0,0,-9],[[1.0,'K','I almost opened the door for it.','shaken'],[8.0,'Y','Open the intake.','reading aloud']],{stage:[1,1]}),
    shot(14,'profile',[-2.5,0,-16],[[1.0,'K','Amina, what does the next line say?','testing'],[5.0,'Y','Open the intake.','reading aloud'],[9.0,'A','Kestrel, that wasn’t me. I put the list away!','frightened']]),
    shot(14,'valve',[-2.8,0,-17],[[0.4,'K','It can play you back. It can’t answer a new question.','quietly'],[6.0,'H','One open valve and we take it to Titan.','grimly'],[11.1,'K','First valve shut.','breathless']],{stage:[11,2],effect:[11,'relay']}),
    shot(14,'creature',[-1,0,-20],[[1.0,'C','Above you. Don’t move.','quietly'],[7.0,'K','It’s waiting for me to make a sound.','softly']],{enemy:[[0,11.9,-27],[0,6,-23]],effect:[3,'call']}),
    shot(15,'trail',[3.3,0,-29],[[1.0,'C','When the pump cycles, it’ll cover your feet. Three seconds.','measured'],[8.0,'K','Moving.','softly']]),
    shot(14,'valve',[2.8,0,-29],[[3.1,'K','That’s two. Amina? You’re awfully quiet.','gently'],[8.0,'A','I miss Mum. We have a knock. Two quick ones, then one slow.','tentative']],{effect:[3,'relay'],stage:[3,3]}),
    shot(13,'lead',[-1,0,-36],[[1.0,'H','Amina’s tapping it on the pipe. Can you hear her?','questioning'],[8.0,'K','Loud and clear, Amina. Now listen.','warmly']]),
    shot(15,'valve',[-2.8,0,-41],[[1.0,'K','Last valve. If this one sticks, I’m taking the whole handle off.','softly'],[7.0,'C','Behind you! On the camera!','shouts'],[11.0,'K','Got it!','strained']],{effect:[9,'relay'],stage:[9,4],enemy:[[0,1,-31],[0,1,-35]]}),
    shot(14,'trail',[1,0,-47],[[1.0,'C','Three closed. But the lift to the antenna deck is gone.','measured'],[7.0,'K','I’ll go outside.','softly'],[10.0,'H','Why go up there?','worried']],{stage:[11,5]}),
    shot(14,'wide',[0,0,-55],[[1.0,'K','That’s where the reserve tank is. I’ll flush your cooling line.','intent'],[8.0,'H','Four minutes of air left, Kestrel.','worried']],{enemy:[[0,1,-38],[0,1,-46]]}),
  ]},
  {name: 'Twelve seconds', set: 'array', start: [0,0,-4], shots: [
    shot(14,'aisle',[0,0,-9],[[1.0,'C','The wreck’s clear. Two signals on the school frequency.','measured'],[8.0,'Y','Open the intake.','reading aloud']],{stage:[8,1]}),
    shot(14,'trail',[-8,6,-18],[[1.0,'K','The checklist. Again.','tense'],[5.0,'C','Can you find the real Amina before we flush the line?','anxious'],[11.0,'K','Maybe.','quietly']],{floating:true}),
    shot(14,'profile',[-9,6,-18],[[1.0,'K','Amina, do our knock. Leave off the last one.','urgent'],[9.0,'C','Just two. I’ve got her channel.','relieved']],{floating:true,effect:[8,'relay'],stage:[8,2]}),
    shot(15,'overhead',[-3,11,-25],[[3.0,'H','I hear you. You gave up your ship for us?','shaken'],[10.0,'K','Hale, tell them to shut their eyes. This’ll kick.','urgent']],{floating:true}),
    shot(14,'creature',[4,11,-31],[[1.0,'A','Kestrel, I hear them again.','frightened'],[7.0,'C','Two of them. Right behind you!','urgent']],{floating:true,enemy:[[-5,11.8,-33],[-2,10,-32]],second:true,effect:[5,'call']}),
    shot(14,'trail',[9,6,-37.5],[[1.0,'K','Control, can I leave it running and get clear?','quietly'],[6.0,'C','You have to hold it by hand. They’ll be on you in seconds.','urgent']],{floating:true,enemy:[[-2,10,-32],[3,4,-34]]}),
    shot(14,'close',[9,6,-37.5],[[1.0,'C','Flushing now. Twelve seconds.','urgent'],[4.2,'H','I can’t ask you to do this.','shaken'],[6.9,'K','You didn’t.','steady'],[10.0,'A','Four. Three. Two. One.','determined']],{floating:true,stage:[2,3],effect:[2,'relay'],enemy:[[3,4,-34],[3,4,-34]]}),
    shot(14,'creature',[5,0,-43],[[0.1,'C','Purge complete. Move, Kestrel!','urgent'],[7.0,'A','Kestrel? Answer me!','panicked'],[11.0,'K','Still here.','breathless']],{enemy:[[3,4,-34],[8,6,-38]],pounce:true,stage:[0,4],effect:[4,'impact']}),
    shot(14,'trail',[0,0,-51],[[2.0,'H','Clean water! Engine running. Air’s back.','relieved'],[8.0,'K','Go. I’ll watch from the window.','warmly']],{enemy:[[8,1,-38],[2,1,-42]]}),
    shot(15,'trail',[0,0,-55],[[1.0,'C','Lifeboat Two, your corridor is clear to Titan.','measured'],[6.0,'H','Everybody ready?','calls out'],[10.0,'A','I’m keeping my eyes open.','determined']],{effect:[9,'latch']}),
  ]},
  {name: 'Another voice', set: 'array', start: [0,0,-55], shots: [
    shot(17,'port',[0,0,-55.6],[[2.0,'A','I can see the rings!','awed'],[7.0,'H','Kestrel, look in the little window. They’re all waving.','softly']],{stage:[0,4]}),
    shot(16,'portside',[.5,0,-55.5],[[1.0,'K','I see you, Amina.','softly'],[5.0,'A','Kestrel’s the name of your ship. What’s yours?','curious'],[11.0,'K','June.','softly']]),
    shot(16,'departure',[.5,0,-55.5],[[1.0,'A','June, the rings have shadows. I drew them wrong.','awed'],[8.0,'K','You gave Saturn wings. I liked it.','warmly']]),
    shot(17,'close',[.5,0,-55.5],[[3.0,'C','The boat has cleared the hull. Thirty-two aboard. Hale included.','measured'],[11.0,'K','Thirty-two safe. Now find me those seven.','quietly']]),
    shot(17,'departure',[.5,0,-55.5],[[1.0,'H','I could squeeze you in the aisle. Let me come back.','concerned'],[7.0,'K','Keep going. Leave a light on for me.','softly'],[12.0,'A','I’ve got the switch.','softly']]),
    shot(16,'portside',[0,0,-55],[[2.0,'C','A weak signal under that loop. It’s from the ore lock.','intent'],[8.15,'K','Let me hear it.','cautious'],[11.5,'S','Doctor Sen here. Did Amina make it?','strained']]),
    shot(16,'close',[0,0,-55],[[1.0,'K','Doctor, what did Amina draw on the back of the paper?','softly'],[7.0,'S','Me. Flying it. Can you get seven of us out of the ore lock?','strained']]),
    shot(15,'return',[0,0,-51],[[2.0,'K','All seven. I’m coming to your door.','firmly'],[6.2,'C','Five rescue boats inbound. I’ve sent your position.','relieved'],[10.6,'K','She saw the rings, Doctor.','moved']]),
    shot(12,'departure',[0,0,-51],[],{credits:true}),
  ]},
];

// Keep shot IDs and camera marks local to each reel when cutting in a scene.
let mark = 0;
for (const [index,reel] of reels.entries()) {
  reel.index = index;
  reel.mark = mark;
  reel.duration ??= reel.shots.reduce((total,item)=>total+item.duration,0);
  mark += reel.duration;
}
function scene(set,name,duration,lines) {
  const origin = [0,0,0];
  return {index:set,set,name,duration,start:origin,shots:[shot(duration,set,origin,lines)]};
}
const passage = scene('passage','The listening dark',20,[]);
const lure = scene('lure','Someone at the glass',40,[
  [1.0,'A','No. I was saving it for Doctor Sen.','quietly'],
  [6.0,'X','Stop. There’s someone behind that door.','urgent'],
  [10.0,'K','Someone’s waving. I’m opening up.','relieved'],
  [14.4,'C','Kestrel, why did you stop?','confused'],
  [18.0,'K','You told me to.','uneasy'],
  [22.0,'Y','Look on the back!','excited'],
  [26.0,'A','That’s my voice.','terrified'],
  [29.7,'K','Amina, close your eyes.','very softly'],
]);
const crossing = scene('crossing','The long way round',60,[
  [1.1,'C','Antenna dead ahead. Check your tether.','measured'],
  [6.0,'A','Do you know why Saturn needs wings?','curious'],
  [10.0,'K','No. Why?','gently'],
  [13.5,'A','Have you ever tried flying with just a belt?','playful'],
  [18.0,'K','I’m doing it right now.','laughing softly'],
  [23.0,'C','Wreckage across the launch path. Pull out. Wait for backup.','alarmed'],
  [29.0,'K','No time. I’ll tow it clear.','intent'],
  [33.0,'C','With your own ship? You’ll burn all your return fuel.','urgent'],
  [38.0,'K','Last time I left a whole crew behind.','quietly'],
  [43.0,'K','I could still hear them knocking when I undocked.','pained'],
  [48.0,'A','I’ll leave a light on for you.','softly'],
  [52.0,'K','Kestrel. Full burn.','determined'],
]);
export const chapters = [
  reels[0],reels[1],passage,reels[2],reels[3],lure,reels[4],crossing,reels[5],reels[6],
];
export let runtime = 0;
for (const chapter of chapters) {
  chapter.startTime = runtime;
  runtime += chapter.duration;
}

export const lineId = (chapter, shot, line) => `${chapter}-${shot}-${line}`;
export const dialogue = Object.fromEntries(chapters.flatMap(chapter =>
  (chapter.shots ?? []).flatMap((shot, s) => shot.lines.map(([, role, words], i) => {
    const {name, voice} = cast[role];
    const direction = shot.lines[i][3] ?? (shot.pounce ? 'urgent' : role === 'C' ? 'measured' : shot.floating ? 'quietly' : 'softly');
    return [lineId(chapter.index, s, i), {speaker: name, voice, script: `[${direction}] ${words}`}];
  }))));

// The playable game's main cast has a different dispatcher. Keep its
// shared performances for the warning and the docking exchange only.
const pickups = {
  visual: {...approach.visual, script: '[quietly] Eight thousand on the manifest. Their main radio’s dead.'},
  mayday: {...approach.mayday, script: '[breathless] Mayday! Engineer Hale, Meridian. We’ve lost gravity. Lifeboat Two is locked in Cargo.'},
  rescue: {...approach.rescue, script: '[urgent] Kestrel, find out who’s still aboard. I’ll call for backup.'},
};
export const firstLines = [
  ['intercept',1.0,'C'],
  ['visual',7.48,'K'],
  ['loop',13.24,'C'],
  ['mayday',19.12,'H'],
  ['warning',25.85,'H',4.36],
  ['rescue',30.65,'C'],
  ['clearance',35.84,'K',4.28],
  ['answer',41.16,'C'],
].map(([id,start,role,length]) => {
  const source = pickups[id] ?? approach[id];
  const speaker = role === 'H' ? 'Hale · Distress recording' : cast[role].name;
  const line = {speaker,voice:cast[role].voice,script:source.script};
  const filmTake = !length;
  if (filmTake) dialogue[id] = line;
  return {id,start,length,role,filmTake,...line};
});
