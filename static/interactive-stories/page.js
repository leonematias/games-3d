import {coach, paragraphs} from './coach.mjs';
import {room} from './room.js';
import {availability,listen,assess} from './mic.js';

import {reader} from '../interactive-reading/reader.js';

import {example} from '../interactive-reading/example.js';
import timing from './voice/timing.json' with {type:'json'};

function voice({box,door,beats},lines){
  let offset=0;
  const takes=['opening',box,door,beats,'last'].map(id=>{
    const take={...timing[id],offset,rate:.82,
      src:new URL('./voice/'+id+'.mp3',import.meta.url).href};
    offset+=take.starts?.length??0;
    return take;
  });
  return takes.map(t=>t.text).join(' ')===lines.join(' ')?takes:null;
}

const clues={box:'copper',door:'east',beats:'three',swap:false};
const {load,message}=reader({
  room,paragraphs,coach,availability,listen,assess,
  pagePractice:state=>{
    const page=paragraphs(state).join(' ');
    return coach(page,{practice:[page.toLowerCase().match(/[a-z]+/g).indexOf('probe')]});
  },
  pageVoice:voice,
  practiceVoice:(state,lines,i)=>example(voice(state,lines)??[],lines,i),
  readyTitle:'Recover the probe',
  instruction:'Read the page for three clues. You can read with or without the mic.',
  unlockHint:()=>document.getElementById('controls').hidden?
    document.getElementById('hint').textContent:'Tap a case or dock, or walk up and press Space.',
  help:()=>'Find the power cell. Open the dock where Nova heard the signal. Send back the same number of beats. Tap to walk and use objects, or move with the arrows and press Space.'
});
document.getElementById('replay').onclick=()=>{
  const change=1+Math.floor(Math.random()*3);
  if(change&1) clues.box=clues.box==='copper'?'silver':'copper';
  if(change&2) clues.door=clues.door==='east'?'west':'east';
  clues.swap=Math.random()<.5;
  clues.beats=['two','three','four'][Math.floor(Math.random()*3)];
  load(clues);
  message('The clues changed! Read to see what’s new.');
};
load(clues);
