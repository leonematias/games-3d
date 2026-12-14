import {DEFENSE_TYPES,wavePreview} from './fortifications.js';

export function createPlanning({defense,level,state,player,keys,toast}){
 const d=defense.status,b=defense.buildings,el=document.createElement('section');el.id='defensePlanning';el.hidden=true;el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-labelledby','planningTitle');
 el.innerHTML=`<div class="planningShell"><header class="planningHeader"><div><span class="eyebrow">ARES / COLONY COMMAND</span><h2 id="planningTitle">Prepare the approaches</h2><p id="planningSubtitle"></p></div><div class="salvageBalance"><small>AVAILABLE SALVAGE</small><strong id="planningSalvage"></strong><span>Recovered automatically from kills</span></div></header><div id="planningLanes" class="planningLanes"></div><div class="planningSelected"><span class="eyebrow" id="selectedPadName"></span><h3 id="selectedPadStatus"></h3><p id="selectedPadHelp"></p></div><div class="buildChoices">${Object.entries(DEFENSE_TYPES).map(([type,spec],i)=>`<button data-build="${type}"><span class="buildKey">${i+1}</span><b>${spec.name}</b><small>${spec.description}</small><strong>${spec.cost} SALVAGE</strong></button>`).join('')}</div><div class="buildMaintenance"><button data-action="upgrade" id="upgradeDefense"></button><button data-action="repair" id="repairDefense"></button><button data-action="sell" id="sellDefense"></button></div><p id="planningMessage" role="status"></p><div class="planningFooter"><span>← → SELECT GATE · 1 / 2 / 3 BUILD<br>Planning holds the timer. B / ESC returns to the field.</span><button data-action="close">B · RETURN TO FIELD</button><button data-action="launch" class="launchWave">ENTER · START WAVE</button></div></div>`;
 document.body.append(el);let signature='',wasOpen=false,message='';
 function select(index){d.selectedPad=(index+4)%4;message='';}
 function toggle(){if(d.phase!=='prepare'){toast('BUILD BETWEEN WAVES · SALVAGE IS SAVED');return;}d.buildOpen=!d.buildOpen;keys.clear();message='';}
 function action(name,type){if(state.mode!=='playing'||d.phase!=='prepare')return false;let ok=false;if(name==='launch'){defense.startWave();keys.clear();return true;}if(name==='close'){d.buildOpen=false;keys.clear();return true;}
  if(name==='build')ok=b.build(d.selectedPad,type);else if(['upgrade','repair','sell'].includes(name))ok=b[name](d.selectedPad);
  message=ok?'Order confirmed. Your defense is ready.':'Order unavailable. Check salvage, pad occupancy and defense health.';return ok;
 }
 el.addEventListener('click',event=>{const button=event.target.closest('button');if(!button||button.disabled)return;if(button.dataset.pad!==undefined)select(Number(button.dataset.pad));else if(button.dataset.build)action('build',button.dataset.build);else action(button.dataset.action);update();});
 function handleKey(event){if(state.mode!=='playing')return false;const code=event.code;if(code==='KeyB'){if(!event.repeat)toggle();event.preventDefault();return true;}
  if(!d.buildOpen){if(code==='KeyE'&&d.phase==='prepare'){const near=b.pads.find(p=>Math.hypot(p.position.x-player.x,p.position.z-player.z)<4);if(near){select(near.index);toggle();return true;}}return false;}
  if(code==='KeyM')return false;if(code==='Tab'){event.preventDefault();const buttons=[...el.querySelectorAll('button:not(:disabled)')],index=buttons.indexOf(document.activeElement);buttons[(index+(event.shiftKey?-1:1)+buttons.length)%buttons.length].focus();return true;}event.preventDefault();if(event.repeat)return true;
  if(['ArrowLeft','ArrowUp'].includes(code))select(d.selectedPad-1);else if(['ArrowRight','ArrowDown'].includes(code))select(d.selectedPad+1);
  else if(['Digit1','Digit2','Digit3'].includes(code))action('build',['gun','flame','fence'][Number(code.slice(-1))-1]);
  else if(code==='KeyU')action('upgrade');else if(code==='KeyE')action('repair');else if(code==='KeyX')action('sell');else if(code==='Enter')action('launch');else if(code==='Escape')action('close');
  keys.clear();return true;
 }
 function update(){const open=state.mode==='playing'&&d.phase==='prepare'&&d.buildOpen;el.hidden=!open;
  if(!open){wasOpen=false;return;}const lanes=wavePreview(level,d.wave),p=b.pads[d.selectedPad];
  const next=JSON.stringify([d.wave,d.salvage,d.selectedPad,b.pads.map(p=>[p.type,Math.ceil(p.hp),p.level]),message]);if(next===signature&&wasOpen)return;signature=next;
  el.querySelector('#planningSubtitle').textContent=`Wave ${d.wave+1} / ${level.waves.length} · ${level.waves[d.wave].count} incoming · Health, ammo and fuel replenished`;
  el.querySelector('#planningSalvage').textContent=d.salvage;
  const laneRoot=el.querySelector('#planningLanes');if(!laneRoot.children.length)laneRoot.innerHTML=lanes.map(l=>`<button data-pad="${l.corner}"><span class="laneTop"><b></b><strong></strong></span><span class="laneEnemies"></span><span class="laneDefense"></span><span class="laneThreat"></span></button>`).join('');
  for(const lane of lanes){const button=laneRoot.children[lane.corner],pad=b.pads[lane.corner];button.classList.toggle('selected',lane.corner===d.selectedPad);button.classList.toggle('primaryThreat',lane.primary);button.setAttribute('aria-pressed',String(lane.corner===d.selectedPad));button.querySelector('b').textContent=`${lane.direction} GATE`;button.querySelector('strong').textContent=`${lane.count} BUGS`;button.querySelector('.laneEnemies').textContent=lane.description;button.querySelector('.laneDefense').textContent=pad.type?`${DEFENSE_TYPES[pad.type].name} · L${pad.level} · ${Math.ceil(pad.hp)}/${pad.maxHp} HP`:'Empty pad · choose a defense';button.querySelector('.laneThreat').textContent=lane.primary?'HEAVIEST APPROACH':'APPROACH SCANNED';}
  el.querySelector('#selectedPadName').textContent=`SELECTED / ${p.name} GATE`;
  el.querySelector('#selectedPadStatus').textContent=p.type?`${DEFENSE_TYPES[p.type].name} · ${p.hp<=0?'DISABLED':`LEVEL ${p.level}`}`:'Choose what to build';
  el.querySelector('#selectedPadHelp').textContent=p.type?'Bugs can damage defenses. Upgrades increase power, range and health, up to level 3. Repair damaged units or dismantle for half the build cost.':'One defense per gate. Turrets need a clear line of fire; electric fences slow bugs within their field. Your four wall sentries remain active.';
  for(const button of el.querySelectorAll('[data-build]'))button.disabled=!!p.type||d.salvage<DEFENSE_TYPES[button.dataset.build].cost;
  const up=el.querySelector('#upgradeDefense'),repair=el.querySelector('#repairDefense'),sell=el.querySelector('#sellDefense');
  up.textContent=!p.type?'U · UPGRADE':p.level>=3?'MAX LEVEL':`U · UPGRADE · ${b.upgradeCost(p)}`;up.disabled=!p.type||p.hp<=0||p.level>=3||d.salvage<b.upgradeCost(p);
  repair.textContent=p.type?`E · REPAIR · ${b.repairCost(p)}`:'E · REPAIR';repair.disabled=!p.type||p.hp===p.maxHp||d.salvage<b.repairCost(p);
  sell.textContent=p.type?`X · DISMANTLE · +${Math.floor(p.spent*.5)}`:'X · DISMANTLE';sell.disabled=!p.type;
  el.querySelector('#planningMessage').textContent=message;
  if(!wasOpen){laneRoot.children[d.selectedPad].focus();wasOpen=true;}
 }
 return {handleKey,update,toggle,action};
}
