import {expedition,groveHunt} from './missions.js';

const $=id=>document.getElementById(id);
const number=n=>String(n).padStart(2,'0');
const compass=['N','NE','E','SE','S','SW','W','NW'];
const icons={
  Observe:'<path d="M2 12Q12 -2 22 12Q12 26 2 12Z"/><circle cx="12" cy="12" r="3.6"/>',
  Explore:'<path d="m1 19 7-12 4 7 4-10 7 15zM5 13l3 1 2-2m4-2 2 1 2-1"/>',
  Hunt:'<circle cx="12" cy="12" r="8"/><path d="M12 1v6m0 10v6M1 12h6m10 0h6"/><circle cx="12" cy="12" r="1"/>',
  Recovery:'<path d="M12 2Q5 10 5 14a7 7 0 0 0 14 0Q19 10 12 2Zm0 8v8m-4-4h8"/>',
  Fieldcraft:'<path d="M3 21 21 3m-1 7 1-7-7 1M8 16v-5l-5 5v5h5l5-5Z"/>'
};
const icon=kind=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+icons[kind]+'</svg>';

export function journal(classic){
  const goals=classic?groveHunt:expedition;
  const tabs=[$('missionTab'),$('controlTab')];
  function select(current){
    for(const tab of tabs){
      tab.setAttribute('aria-selected',String(tab===current));
      tab.tabIndex=tab===current?0:-1;
      $(tab.getAttribute('aria-controls')).hidden=tab!==current;
    }
    $('controls').scrollTop=0;
  }
  for(const tab of tabs){
    tab.onclick=()=>select(tab);
    tab.onkeydown=e=>{
      if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
      e.preventDefault();
      const next=e.key==='Home'?tabs[0]:e.key==='End'?tabs[1]:tabs.find(t=>t!==tab);
      select(next);next.focus();
    };
  }
  let previous,heading,listed;
  function guide(s){
    const index=s.mission?.index??s.kills??0;
    if(listed===index)return;
    listed=index;
    const now=goals[index];
    $('missionCount').textContent=index+' / '+goals.length+' completed';
    $('missionBar').style.width=100*index/goals.length+'%';
    $('missionBadge').innerHTML=icon(now?.kind||'Hunt');
    $('missionArea').textContent=now?now.area+'  /  '+now.kind:'All missions complete';
    $('missionName').textContent=now?.title||'Hunt complete';
    $('missionHint').textContent=now?.hint||'Every objective in this hunt is checked off.';
    $('missionList').replaceChildren(...goals.map((goal,i)=>{
      const row=document.createElement('li');
      const done=i<index;
      row.className=done?'done':i===index?'current':'later';
      if(i===index)row.setAttribute('aria-current','step');
      const status=done?'Completed':i===index?'Current':'Locked';
      row.setAttribute('aria-label',status+' · '+goal.title);
      row.innerHTML='<span>'+(done?'✓':number(i+1))+'</span>'+icon(goal.kind)+'<span>'+goal.title+'</span>';
      return row;
    }));
  }
  function display(s){
    const mission=s.mission;
    if(!mission)return;
    const banner=mission.banner;
    const t=s.time+s.fall;
    if(previous!==banner||!banner){
      previous=banner;
      const goal=goals[mission.index];
      $('objective').textContent=goal?number(mission.index+1)+'  ·  '+goal.title:'All missions complete';
      if(banner){
        const event=goals[banner.index];
        $('dispatch').classList.toggle('complete',banner.done);
        $('dispatchType').textContent=banner.done?'✓  Mission complete':'Mission '+number(banner.index+1)+'  /  '+event.area;
        $('dispatchName').textContent=event.title;
        $('dispatchIcon').innerHTML=icon(event.kind);
      }
    }
    const facing=compass[(Math.round(s.p.yaw*4/Math.PI)+8)%8];
    if(facing!==heading){heading=facing;$('direction').textContent=facing;}
    const age=banner?t-banner.at:Infinity,limit=banner?.done?1.82:3.55;
    const box=$('dispatch');
    box.hidden=age>=limit;
    if(!box.hidden){
      box.style.opacity=Math.min(1,age*8,(limit-age)*4);
      box.style.transform='translate(-50%,'+Math.min(0,age*41-9)+'px)';
      if(banner.done)$('dispatchName').style.setProperty('--stroke',Math.min(1,Math.max(0,(age-.18)*1.8)));
    }
    $('aim').style.setProperty('--observed',mission.progress+'turn');
  }
  return {display,open(s){guide(s);select(tabs[0]);}};
}
