import {gear,windYaw,direction,bearing,wrap} from './fieldcraft.js';

const $=id=>document.getElementById(id);
const behaviour={circle:'Circling',wait:'Lying in wait',spring:'Ready to spring',inspect:'Inspecting',hunt:'Hunting herd',pounce:'Striking prey',feast:'Feeding on prey',patrol:'Patrolling',watch:'Watching',investigate:'Investigating',search:'Searching',
  lured:'Following bait',feed:'Feeding',return:'Withdrawing',roar:'Alerted',run:'Charging',
  recover:'Recovering',bite:'Biting',hit:'Staggered'};
export function fieldHud(s){
  const f=s.field,r=s.rex||{},a=f.preview||f.building;
  $('crown').textContent=r.crown?.name.toUpperCase()||'';
  const active=!!a||f.inspect||s.crouched;
  const scent=r.hp&&s.visible&&Math.cos(bearing(s.p,r)-windYaw)>.86;
  $('field').hidden=!active&&!f.sign&&(s.p.z>35||r.hp&&r.active);
  $('wind').style.transform='rotate('+(windYaw-s.p.yaw)+'rad)';
  $('airflow').textContent='Wind '+direction(windYaw-s.p.yaw);
  $('stance').textContent=[s.crouched?'Sneaking':'',scent?'Scent toward rex':''].filter(Boolean).join('  /  ');
  $('gear').textContent=f.wood+' wood   ·   '+f.meat+' bait';
  let prompt='',tip='';
  if(a){
    const g=gear[a.type];
    prompt=g.name+'  /  '+g.cost+(a.type?' wood':' meat');
    tip=g.description;
    if(f.building)tip='Setting  ·  '+Math.ceil((g.build-s.time+a.start)*10)/10+' s   /   Stand still';
    else tip+='   ·   '+(a.issue||'E Set')+'   ·   T Next   X Cancel';
  }else if(f.inspect){
    prompt=f.reading;
    tip=f.sign?.crown?.tip||'Stay still in cover · Keep your scent away from the rex';
  }else if(f.sign&&(!r.hp||!r.active)&&r.mode!=='lured'&&r.mode!=='snared'){
    prompt=s.crouched?f.reading:'Hold F  ·  Read trail';
  }
  $('fieldNotes').hidden=!prompt;
  $('fieldNotes').classList.toggle('blocked',!!a?.issue);
  $('finding').textContent=prompt;$('tip').textContent=tip;
  $('retrieve').textContent=!a&&f.close?'X  ·  Recover '+gear[f.close.type].name:'';
  if(f.food)$('make').textContent=f.food.kind==='compy'||f.food.kind==='raptor'?'E  ·  Harvest   /   +1 bait +1 wood':'E  ·  Carcass   /   Collect 2 meat bait';
  if(a)$('make').textContent='';
  let label='';
  if(r.visible&&r.hp){
    label=r.mode==='snared'?gear[r.trap].name+' · '+Math.max(0,r.timer).toFixed(1)+' s':
      !r.active&&r.alert>0?'Spotting you':behaviour[r.mode]||'';
    if(!r.active&&r.mode==='investigate'&&r.clue)label+=' · '+r.clue;
    if(r.mode==='inspect')label=r.inspect.type?'Checking trap':'Sniffing bait';
    if(r.detour)label='Skirting danger';
    if(r.rush)label='Rushing';
    else if(r.mode==='run'&&s.time-r.contact>.5)label='Lost sight';
  }
  $('behaviour').textContent=label.toUpperCase();
}
