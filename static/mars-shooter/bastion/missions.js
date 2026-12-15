// The route id doubles as a save namespace. Only authored ids can select a slot.
export const missions=[
  {id:'contact',name:'First Contact',type:'Wave 01',wave:0,
    goal:'Give the order to open fire and hold the outer wall with all ten marines.'},
  {id:'road',name:'Supply Road',type:'Retreat',wave:0,crossing:true,
    goal:'Lead the squad across the exposed road. Get Park moving again.'},
  {id:'split',name:'Split Front',type:'Wave 02',wave:1,
    goal:'Reach Reed and Finn on opposite flanks. Keep the rammers away from the gate.'},
  {id:'bridge',name:'The Bridge',type:'Retreat',wave:1,crossing:true,
    goal:'Cover the squad across the bridge, then drop the span behind you.'},
  {id:'atlas',name:'The Foundry',type:'Atlas I',mech:true,
    goal:'Board Stormbreaker. Protect Reed and the runners inside the perimeter.'},
  {id:'atlas2',name:'Into the Swarm',type:'Atlas II',mech:'blackout',
    goal:'Take the mechs beyond the gate. Restore three coils and defend Substation Seven.'},
  {id:'ridge',name:'Race to the Gate',type:'Atlas II',mech:'return',
    goal:'Bring both mechs home before the swarm overruns the power line.'},
  {id:'convoy',name:'Dust Run',type:'On foot',mech:'rout',
    goal:'Survive ejection and follow the flares through the storm to the pickup zone.'},
  {id:'roadhog',name:'Rear Guard',type:'Roadhog',mech:'convoy',
    goal:'Park drives. Take the rear gun and clear both flanks on the run to Bastion.'},
  {id:'leviathan',name:'Leviathan',type:'Roadhog',mech:'loom',
    goal:'Break the exposed amber joints before the Leviathan catches Roadhog.'},
  {id:'breach',name:'The Breach',type:'Wave 03',wave:2,
    goal:'Seal the east shutter and hold the inner wall against the burrowers.'},
  {id:'fallback',name:'Falling Back',type:'Wave 04',wave:3,
    goal:'Defend the south wall through the blackout, then fall back to the landing pad.'},
  {id:'stand',name:'Last Stand',type:'Wave 05',wave:4,
    goal:'Protect Vale and keep the relay transmitting until Ares Seven can land.'},
  {id:'extraction',name:'Extraction',type:'Boarding',wave:5,
    goal:'Sprint down the ramp and board Ares Seven before your suit fails.'}
];
const chapterId=new URLSearchParams(location.search).get('chapter');
export const chapterAtLoad=missions.find(m=>m.id===chapterId);
export const saveSlot=mission=>mission?'bastion-'+mission.id+'-v1':'bastion-eleven-v1';

export function loadCheckpoint(mission){
  try{return JSON.parse(localStorage.getItem(saveSlot(mission)));}catch{return null;}
}

export function missionMenu(chapter,checkpoint,play){
  const primary=document.getElementById('primary'),panel=primary.parentElement;
  const controls=document.createElement('div');
  controls.id='storyActions';
  primary.after(controls);
  const url=new URL(location.href);
  url.searchParams.delete('chapter');
  if(checkpoint){
    const replay=document.createElement('button');
    replay.id='restart';replay.textContent=chapter?'REPLAY MISSION':'NEW STORY';
    replay.onclick=()=>play(chapter);
    controls.append(replay);
  }
  const choose=document.createElement('button');
  choose.id='chooseMission';choose.textContent='MISSION SELECT';
  choose.setAttribute('aria-haspopup','dialog');
  controls.append(choose);
  if(chapter){
    const back=document.createElement('a');
    back.href=url.href;back.textContent='← MAIN MENU';controls.append(back);
  }
  const dialog=document.createElement('dialog');
  dialog.id='missions';dialog.setAttribute('aria-labelledby','missionHeading');
  dialog.innerHTML=`
    <div class="roster">
      <div class="chapterHeading">
        <h2 id="missionHeading">Mission select</h2>
        <button class="exit">Esc · Back</button>
      </div>
      <div class="chapters" role="listbox" aria-label="Missions"></div>
    </div>
    <div class="missionBrief">
      <img alt="">
      <div class="details">
        <div class="missionType"></div>
        <h3></h3>
        <p></p>
        <button class="launch">Start mission <span>↵</span></button>
        <button class="continue" hidden>Resume</button>
        <small>Mission progress saves separately from your story.</small>
      </div>
    </div>`;
  panel.after(dialog);
  const find=s=>dialog.querySelector(s);
  const list=find('.chapters'),launch=find('.launch'),resume=find('.continue'),photo=find('img');
  const number=i=>String(i+1).padStart(2,'0');
  let index=Math.max(0,missions.indexOf(chapter));
  const options=missions.map((m,i)=>{
    const row=document.createElement('div');
    row.setAttribute('role','option');row.dataset.id=m.id;
    row.innerHTML='<span>'+number(i)+'</span><b>'+m.name+'</b><small>'+m.type+'</small>';
    row.onclick=()=>select(i);
    list.append(row);return row;
  });
  function select(i){
    index=i;
    options.forEach((row,n)=>{
      row.tabIndex=n===i?0:-1;
      row.setAttribute('aria-selected',n===i);
    });
    const m=missions[i];
    resume.hidden=!loadCheckpoint(m);
    launch.firstChild.textContent=resume.hidden?'Start mission ':'Restart ';
    photo.src=new URL('./missions/'+m.id+'.jpg',import.meta.url).href;
    find('.missionType').textContent='MISSION '+number(i)+'   /   '+m.type;
    find('h3').textContent=m.name;find('p').textContent=m.goal;
    options[i].focus({preventScroll:true});options[i].scrollIntoView({block:'nearest'});
  }
  choose.onclick=()=>{dialog.showModal();select(index);};
  find('.exit').onclick=()=>dialog.close();
  dialog.onclose=()=>{if(choose.isConnected)choose.focus();};
  function start(saved){
    const m=missions[index];
    url.searchParams.set('chapter',m.id);
    // Keep the normal death/reload path on this mission's own save.
    history.replaceState(history.state,'',url);
    dialog.close();play(m,saved);
  }
  launch.onclick=()=>start(null);
  resume.onclick=()=>start(loadCheckpoint(missions[index]));
  dialog.onkeydown=e=>{
    e.stopPropagation();
    if(e.key==='Escape')return;
    const next={ArrowDown:index+1,ArrowUp:index-1,Home:0,End:missions.length-1}[e.key];
    if(next!==undefined){
      e.preventDefault();select((next+missions.length)%missions.length);
    }else if(e.key==='ArrowRight'&&!resume.hidden){
      e.preventDefault();resume.focus();
    }else if(e.key==='ArrowLeft'){
      e.preventDefault();select(index);
    }else if(list.contains(e.target)&&(e.key==='Enter'||e.key===' ')){
      e.preventDefault();if(!e.repeat)launch.click();
    }
  };
  function navigate(e){
    if(!['ArrowUp','ArrowDown'].includes(e.key))return;
    const links=[primary,...controls.querySelectorAll('button,a'),panel.querySelector('[data-arcade]')];
    const i=links.indexOf(e.target);
    if(i<0)return;
    e.preventDefault();links[(i+(e.key==='ArrowDown'?1:-1)+links.length)%links.length].focus();
  }
  panel.addEventListener('keydown',navigate);
  return {remove(){panel.removeEventListener('keydown',navigate);dialog.remove();controls.remove();}};
}
