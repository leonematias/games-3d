import {arrows} from './arrows.js';
import {tools,braceTime} from './hunter.js';

const $=id=>document.getElementById(id);
export function hunterHud(s){
  const h=s.hunter,k=h.weapon,tool=tools[k],a=h.focus;
  const armed=s.field?.preview||s.field?.building;
  const draw=(name,value)=>{
    $(name).firstElementChild.style.transform='scaleX('+value/100+')';
    $(name).nextElementSibling.textContent=Math.ceil(value);
  };
  draw('life',h.hp);draw('breath',h.stamina);
  $('wraps').textContent=h.wraps;
  $('vitals').classList.toggle('bleeding',h.bleed>0);
  $('condition').textContent=h.bleed?'Bleeding':h.water?'Healing':h.winded?'Winded':'';
  $('hud').classList.toggle('hurt',h.hurt>0);
  for(const id in tools){
    if(tools[id].capacity)$(id).lastElementChild.textContent=h[id];
  }
  $('rounds').hidden=!!tool;
  $('action').hidden=!tool||!!armed||s.field?.inspect;
  if(tool){
    $('action').textContent=tool.name+(tool.wood?'  ·  '+h[k]+' / '+tool.capacity+'   ·   '+(s.field||h).wood+' wood':'');
  }
  if(!armed&&a){
    $('make').textContent=a.kind==='arrow'?'E  ·  Recover '+arrows[a.type].name+' arrow':a.tool?'E  ·  Recover '+a.tool:a.kind==='water'?'E  ·  Drink   /   Recover over 6 s':
      a.kind==='fruit'?'E  ·  Sunfruit   /   Health + stamina':
      a.kind==='herb'?(k==='knife'?'E  ·  Cut blueleaf   /   2 bandages':'E  ·  Blueleaf   /   Knife for double yield'):
      k==='knife'?'E  ·  Cut briars   /   Bandage':'Thorns   /   Use knife to clear';
    $('make').style.borderColor=a.kind==='briar'?'#fe7655':a.kind==='herb'?'#88ddef':'#edc37b';
  }
  const charge=s.herd.some(r=>r.hp&&r.mode==='bite');
  const warn=s.herd.some(r=>r.hp&&r.swing);
  const ready=h.braced>0&&h.braced<=braceTime-.18;
  $('aim').classList.toggle('set',ready);
  if(warn)$('notice').textContent='Tail sweep  ·  Back away';
  else if(h.braced)$('notice').textContent=ready?'Braced  ·  '+h.braced.toFixed(1)+' s':'Planting spear';
  else if(k==='spear'&&!armed&&h.spear&&!h.guard&&!h.attack&&!h.recovery&&h.stamina>=24&&
      (charge||s.visible&&s.rex.mode==='run'&&Math.hypot(s.p.x-s.rex.x,s.p.z-s.rex.z)<10))
    $('notice').textContent=s.crouched?'C  Stand  ·  Hold Shift':'Stand still  ·  Hold Shift';
}
