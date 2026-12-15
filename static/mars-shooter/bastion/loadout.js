// Fixed key order. The 72 × 32 silhouettes share the slot's state color.
const weapons=[
  {id:'machinegun',name:'MG',ammo:s=>s.mag+s.reserve,icon:`
    <path fill-rule="evenodd" d="M1 12h11l6-3h7l3-4h13l3 4h11v3h11v-2h5v8h-5v-2H54l-4 3H24l-6 3-2 6H9l3-10H8l-6 5H1zm29-5-1 2h12l-2-2zm8 5v3h3v-3zm5 0v3h3v-3zm5 0v3h3v-3z"/>
    <circle cx="31" cy="23" r="7"/><path d="M40 20h4v6h-4zM22 19h3v5h-3z"/>`},
  {id:'flame',name:'Flame',ammo:s=>Math.ceil(s.fuel),icon:`
    <path d="M3 12h15l3-4h16v3h10l7-3v12l-7-3H35v3H21l-4 8h-7l3-10H8l-5 4zm4-9h8a4 4 0 0 1 4 4v3H3V7a4 4 0 0 1 4-4"/>
    <path fill="none" stroke="currentColor" stroke-width="2.5" d="M5 20v3q0 7 10 7t12-10"/>
    <path d="M57 15Q59 9 65 10L63 6q7 2 8 9-1 7-10 7l4-5q-6 3-8-2"/>`},
  {id:'shotgun',name:'Shotgun',ammo:s=>s.shells+s.spareShells,icon:`
    <path d="M1 16h12l10-5h12v7h-9l-6 3-2-2L2 28zm35-5h31V8h3v7H36zm1 6h5v3h-5zm21 0h10v3H58z"/>
    <path fill-rule="evenodd" d="M41 16h18v6H41zm4 1v4h2v-4zm4 0v4h2v-4zm4 0v4h2v-4z"/>`},
  {id:'comet',name:'Comet',ammo:s=>s.missiles,icon:`
    <path d="M1 6l9 4v9l-9 4zm11 3h5v11h-5zm7 1h29v9H19zm31-3h6v15h-6zm8 3q8 0 13 5-5 4-13 4zM29 3h12v5H29zm-4 18h14l-3 3h-5l-2 6h-7zm17 0h4l1 7h-4z"/>`},
  {id:'hades',name:'Hades',icon:`
    <g transform="translate(36 16)"><circle r="5"/>
    <g fill="none" stroke="currentColor" stroke-width="2.2"><circle r="11" stroke-dasharray="14 3.28"/>
    <ellipse rx="24" ry="6" transform="rotate(-18)"/></g><path d="M-1-16h2v8h-2zm0 24h2v8h-2z"/></g>`}
];

export function weaponStrip(state,combat,hades,issue){
  const strip=document.createElement('ol');
  strip.id='weaponStrip';strip.setAttribute('aria-label','Weapons and total ammunition');
  document.querySelector('.footerCenter').append(strip);
  const slots=weapons.map(({id,name,icon,ammo},i)=>{
    const slot=document.createElement('li'),key=i+1;
    slot.dataset.weapon=id;
    slot.innerHTML=`<kbd>${key}</kbd><svg viewBox="0 0 72 32" aria-hidden="true">${icon}</svg>
      <div>${name} <b></b></div>`;
    strip.append(slot);
    const label=slot.querySelector('b');
    let previous;
    return wave=>{
      const locked=wave<issue[id],active=!combat.mounted&&id===state.weapon;
      const total=ammo?.(state);
      const value=locked?'W'+issue[id]:ammo?total:!hades.enabled()?'OFF':hades.remaining?Math.ceil(hades.remaining)+'s':'RDY';
      const mode=locked?'locked':total===0?'empty':id==='hades'?(hades.enabled()?'special':'offline'):'';
      const signature=mode+value+active;
      if(signature===previous)return;
      previous=signature;
      slot.className=mode;
      slot.setAttribute('aria-current',String(active));
      slot.setAttribute('aria-label',key+' '+name+', '+(locked?'unlocks wave '+issue[id]:total===0?'empty':value));
      label.textContent=value;
    };
  });
  return wave=>{for(const update of slots)update(wave);};
}
