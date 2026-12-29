import {Vector3} from 'three';
import {habitats} from './habitats.js';

// Profile sketches in the same order as the field notes.
const profiles={
  crest:'M0 37Q20 34 35 22Q44 14 58 20Q70 24 78 9L65 1Q70 -1 83 6L96 16L91 19L84 16Q79 26 67 31L72 43H65L59 32H51L46 37L48 47H39L38 30Q17 38 0 37Z',
  trike:'M0 37Q15 29 25 18Q38 8 59 16L57 5Q71 2 77 19L94 9L85 24L97 21L93 32L97 36L90 38L76 31L66 32L69 45H60L55 33H37L32 45H22L26 30Z',
  long:'M0 44Q9 28 29 24Q37 14 56 20Q67 24 76 8Q80 1 89 3L97 7L94 10L86 9Q77 24 62 30L64 46H57L53 32H41L38 46H31L32 29Q11 34 0 44Z',
  club:'M1 31Q0 26 11 26L16 30L28 25L24 18L34 21L33 14L41 17L43 10L50 15L56 8L60 14L69 10L70 16L80 13L78 21L89 18L87 25L98 31L94 36L82 34L78 43H69L69 34H47L44 43H34L36 32L16 34L10 38Q2 38 1 31Z'
};
const key='rainforest.sightings.v1';
function saved(){
  try{
    const ids=JSON.parse(localStorage.getItem(key));
    if(Array.isArray(ids))return new Set(habitats.filter(h=>ids.includes(h.id)).map(h=>h.id));
  }catch{} // A private browsing session can still complete the walk.
  return new Set();
}

export function guide(forest,animals,reset){
  const find=id=>document.getElementById(id);
  const book=find('journal'),entry=find('entry'),score=find('score');
  const identify=find('identify'),bearing=find('bearing');
  const arrow=bearing.querySelector('svg'),label=bearing.querySelector('span');
  const found=saved(),point=new Vector3();
  const next=()=>habitats.find(h=>!found.has(h.id));
  let destination=next(),sighting=null,dirty=false;
  function count(){
    score.textContent=found.size+'/'+habitats.length;
    bearing.hidden=!destination;
  }
  function save(){
    try{localStorage.setItem(key,JSON.stringify([...found]));}catch{}
    count();
  }
  function open(title,kicker,observe=false){
    reset();dirty=true;
    book.classList.toggle('observe',observe);
    entry.innerHTML='<small>'+kicker+'</small><h2 id="heading">'+title+'</h2>';
    if(!book.open)book.showModal();
    book.scrollTop=0;
  }
  const close=()=>book.close();
  find('close').onclick=close;
  function text(content){
    const p=document.createElement('p');
    p.textContent=content;entry.append(p);return p;
  }
  function button(content,click,style='action',parent=entry){
    const b=document.createElement('button');
    b.className=style;b.textContent=content;b.onclick=click;
    parent.append(b);return b;
  }
  function journal(){
    const complete=found.size===habitats.length;
    open(complete?'All four identified':'Field guide','Rainforest  ·  '+found.size+' of '+habitats.length+' recorded');
    text('Choose a habitat to follow the arrow. Face a dinosaur within 15 m and select Identify.');
    for(const h of habitats){
      const b=button('',()=>{destination=h;count();close();},'species'+(h===destination?' active':''));
      b.innerHTML='<svg viewBox="0 0 100 50" aria-hidden="true"><path d="'+profiles[h.id]+'"/></svg>'+
        '<div><strong>'+h.name+'</strong><small>'+h.place+'</small><span>'+h.clue+'</span></div>'+
        '<i>'+(found.has(h.id)?'✓':'›')+'</i>';
      b.setAttribute('aria-pressed',String(h===destination));
    }
    if(destination)button('Hide directions',()=>{destination=null;count();close();});
    if(found.size)button('Start a new field guide',()=>{
      open('Clear your sightings?','New field guide');
      text('This removes your saved sightings from this browser.');
      button('Clear sightings',()=>{found.clear();destination=next();save();close();},'action gold');
      button('Keep my guide',journal);
    });
  }
  function record(h){
    found.add(h.id);
    if(destination===h)destination=next();
    save();
    open(h.name,next()?'Sighting recorded  ·  '+score.textContent:'Field guide complete  ·  '+score.textContent,true);
    text(next()?h.clue:'You identified all four herbivores. Keep exploring or revisit a habitat from your field guide.');
    button(destination?'Continue to '+destination.place:'Keep exploring',close,'action gold');
  }
  function observe(){
    if(!sighting||book.open||found.has(sighting.habitat.id))return;
    const h=sighting.habitat;
    open('Which dinosaur is this?',h.place,true);
    const clue=text(h.clue);
    clue.setAttribute('role','status');
    const grid=document.createElement('div');
    grid.id='choices';entry.append(grid);
    for(const option of [...habitats].sort((a,b)=>a.name.localeCompare(b.name))){
      const b=button(option.name,()=>{
        if(option===h)return record(h);
        b.disabled=true;
        clue.textContent='Look again. '+h.clue;
      },'',grid);
    }
  }
  find('guide').onclick=bearing.onclick=journal;
  identify.onclick=observe;
  find('trail').hidden=false;
  count();

  // Check the torso in camera space, then clip the sight line against
  // trunk cores. A nearby animal behind the viewer cannot be logged.
  function visible(a,camera,d2){
    const {x,z}=camera.position,dx=a.x-x,dz=a.z-z;
    point.set(a.x,forest.ground(a.x,a.z)+a.height,a.z).project(camera);
    if(point.z>1||point.z<0||Math.abs(point.x)>.84||Math.abs(point.y)>.78)return false;
    return !forest.obstacles.some(([u,v,r])=>{
      if(r<.6)return false;
      const t=((u-x)*dx+(v-z)*dz)/d2;
      return t>0&&t<1&&(x+t*dx-u)**2+(z+t*dz-v)**2<(.62*r)**2;
    });
  }
  function update(camera,yaw){
    const {x,z}=camera.position;
    let nearest=Infinity,target=destination,best=15*15;
    sighting=null;
    for(const a of animals.visitors){
      const d2=(a.x-x)**2+(a.z-z)**2;
      if(a.habitat===destination&&d2<nearest){nearest=d2;target=a;}
      if(!found.has(a.habitat.id)&&d2<=best&&visible(a,camera,d2)){
        sighting=a;best=d2;
      }
    }
    identify.hidden=!sighting;
    if(destination){
      const angle=Math.atan2(target.x-x,z-target.z)-yaw;
      arrow.style.transform='rotate('+angle+'rad)';
      const title=destination.place+' · '+Math.round(Math.sqrt(nearest))+' m';
      if(label.textContent!==title)label.textContent=title;
    }
  }
  function keydown(e){
    if(book.open){
      if(e.code==='Escape'){e.preventDefault();close();}
      return true;
    }
    if(e.repeat)return false;
    if(e.code==='KeyG')journal();
    if(e.code==='KeyE')observe();
    return book.open;
  }
  // Recompose the paused frame in the space outside the question,
  // including when the phone rotates while the guide is open.
  addEventListener('resize',()=>{dirty=true;});
  function paused(camera,draw){
    if(!book.open){
      if(camera.view?.enabled)camera.clearViewOffset();
      return false;
    }
    if(dirty){
      dirty=false;
      if(sighting&&book.classList.contains('observe')){
        const a=sighting;
        camera.lookAt(a.x,forest.ground(a.x,a.z)+a.height,a.z);
        const panel=book.getBoundingClientRect(),side=innerHeight<=520;
        camera.setViewOffset(innerWidth,innerHeight,side?(innerWidth-panel.left)*.5:0,
          side?0:(innerHeight-panel.top)*.5,innerWidth,innerHeight);
      }
      camera.updateMatrixWorld();
      forest.plots.update(camera);
      draw();
    }
    return true;
  }
  return {update,keydown,paused};
}
