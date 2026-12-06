import pages from './story.json' with {type:'json'};
import {reader} from '../interactive-reading/reader.js';
import {listen,availability,assessAudio} from '../interactive-reading/mic.js';
import {room} from './room.js';
import {pageVoice,take} from './voice.js';

import {example} from '../interactive-reading/example.js';

const $=id=>document.getElementById(id);
const cues={
  // Reviewed and edited GPT Audio drafts, mixed with the original cues.
  brazil:'The last part rhymes with hill. Brazil.',
  tears:'Tears rhymes with ears.',
  half:'Half rhymes with calf.',
  match:'Match rhymes with catch.',
  grown:'Grown rhymes with known.',
  goal:'Goal rhymes with pole.',
  cones:'Cones rhymes with bones.',
  right:'Right rhymes with light.',
  wide:'Wide rhymes with tide.',
  swedish:'Listen for dish at the end. Swedish.',
  path:'Path rhymes with bath.',
  crackling:'Listen for crack at the start. Crackling.',
  rolling:'Listen for roll. Rolling.',
  cheeks:'Cheeks rhymes with weeks.',
  father:'Listen for th as in this. Father.',
  joking:'Listen for joke. Joking.',
  scored:'Listen for score. Scored.',
  practice:'Two beats. Prac, tice. Practice.',
  fifteen:'Listen for teen at the end. Fifteen.',
  between:'The last part rhymes with green. Between.',
  corner:'Listen for corn. Corner.',
  promise:'Two beats. Promise.',
  slipped:'Slipped rhymes with tripped.',
  blocked:'Blocked rhymes with locked.',
  dropped:'Dropped rhymes with stopped.',
  seventeen:'Listen for seven, then teen. Seventeen.',
  imagine:'Three beats. Imagine.',
  guards:'Start with guard. Add the sound at the end. Guards.',
  touched:'Listen for touch. Touched.',
  grass:'Blend the first two sounds, like in green. Grass.',
  before:'Listen for fore at the end. Before.',
  final:'The first part rhymes with my. Final.',
  playing:'Play, then ing. Playing.',
  radio:'Three beats. Radio.', beside:'Start with be, then side. Beside.',
  promised:'Listen for promise. Promised.',
  cheer:'Cheer rhymes with near.',
  senior:'The first beat sounds like see. Senior.',
  receive:'The last part rhymes with leave. Receive.',
  teammate:'Team, then mate. Teammate.',
  goalkeeper:'Goal, then keeper. Goalkeeper.',
  defender:'Listen for defend. Defender.',
  around:'Listen for round. Around.',
  flicked:'Flicked rhymes with kicked.',
  struck:'Struck rhymes with truck.',
  volley:'Volley rhymes with jolly.'
};
function coach(page,{practice}){
  const words=page.toLowerCase().match(/\p{L}+/gu);
  const tips=[];
  for(const i of practice){
    if(!Number.isInteger(i)) continue;
    const word=words[i];
    if(Object.hasOwn(cues,word)&&!tips.some(t=>t.word===word))
      tips.push({i,word,tip:'Let’s try “'+word+'”. '+cues[word]});
    if(tips.length===2) break;
  }
  return tips;
}

const tasks=[
  'Listen to the radio. Then comfort Dad.',
  'Find your cones. Ask for a pass. Aim for the open corner.',
  'Recreate the goal. What did Pelé do first?'
];
let index;
const book=reader({
  room, pageVoice, paragraphs:i=>pages[i].lines, coach, listen,
  practiceVoice:(i,lines,word)=>example([pageVoice(i,lines)],lines,word),
  pagePractice:i=>{
    const text=pages[i].lines.join(' '), word=['crackling','goalkeeper','volley'][i];
    return coach(text,{practice:[text.toLowerCase().match(/\p{L}+/gu).indexOf(word)]});
  },
  availability:()=>availability('/games-3d/peles-promise/coach'),
  assess:(blob,i,signal,mode)=>assessAudio('/games-3d/peles-promise/assess/'+(i+1),'X-Pele-Consent',blob,signal,mode),
  readyTitle:'Ready to play?',
  instruction:'Read the page to find out what Pelé did. You can read with or without a mic.',
  unlockHint:i=>tasks[i],
  help:i=>tasks[i]+' Walk with arrows or tap the ground. Press Space or the gold button to act. Tap a person or object to walk up to it. Use the page number to change scenes.'
});
function turn(i){
  index=i;
  const page=pages[i];
  $('pages').querySelector('span').textContent=(i+1)+' / '+pages.length;
  $('art').src=page.art+'.jpg';$('art').alt=page.alt;
  $('mission').textContent=page.title;
  $('place').textContent=page.place;
  $('ending').hidden=true;
  $('room').setAttribute('aria-label',page.title);
  history.replaceState(null,'',location.pathname+location.search+'#page-'+(i+1));
  book.load(i);
}
function end(){
  book.interrupt();
  $('ending').hidden=false;
  $('next').hidden=true;
  $('endVoice').focus();
}
$('next').onclick=()=>index===pages.length-1?end():turn(index+1);
$('againBook').onclick=()=>turn(0);
$('endVoice').onclick=()=>book.speak(take('ending'));
$('pages').onclick=()=>{
  book.interrupt();
  book.modal('Pick a page','Changing pages clears this recording and restarts the scene.',
    pages.map((p,i)=>[(i+1)+' · '+p.title,()=>turn(i)]));
};
function fromHash(){
  const page=Number(location.hash.match(/^#page-([1-3])$/)?.[1]||1);
  turn(page-1);
}
window.addEventListener('hashchange',fromHash);
fromHash();
