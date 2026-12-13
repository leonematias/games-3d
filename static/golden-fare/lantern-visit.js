import {buildings,nearDoor,roomAt,roomCenter} from './lantern-key.js';
import {loadStudio} from './lantern-interior.js';

export const studioStops=buildings.map(b=>({...b.curb,id:'studio-'+b.id,type:'vista',name:b.name,studio:true}));
export function studioDirectory($,launch){
  const dialog=$('studio-directory');
  for(const [i,b] of buildings.entries()){
    const button=document.createElement('button'),title=document.createElement('strong'),job=document.createElement('span');
    title.textContent=b.name;job.textContent=b.job+' · '+b.rooms[b.target];button.append(title,job);
    button.onclick=()=>{
      dialog.close();
      launch({id:'drive',title:'Lantern Key',detail:b.brief+' Park by the marquee, press F to step out, then E at the door. Your taxi will wait.',
        start:{...b.curb,z:b.curb.z-4.6,yaw:0},stops:[studioStops[i]],studio:true});
    };
    $('studio-options').append(button);
  }
  $('studio-start').onclick=$('studio-menu').onclick=()=>dialog.showModal();
  $('studio-back').onclick=()=>dialog.close();
}
function plan(canvas,level,p){
  const c=canvas.getContext('2d'),s=canvas.width/47,pos=n=>(n+23.5)*s;
  c.fillStyle='#182f32';c.fillRect(0,0,canvas.width,canvas.height);
  const current=roomAt(p.x,p.z),target=level.job==='carry'?7:level.site.target;
  for(const [i,color] of [[current,'#36594f'],...(['seek','carry'].includes(level.job)?[[target,'#7f6543']]:[])]){
    const r=roomCenter(i);c.fillStyle=color;c.fillRect(pos(r.x-7),pos(r.z-7),14*s,14*s);
  }
  c.fillStyle='#eadfc2';
  for(const w of level.walls)c.fillRect(pos(w.x-w.w/2),pos(w.z-w.d/2),Math.max(1.5,w.w*s),Math.max(1.5,w.d*s));
  for(const g of level.patrols){
    if(!g.pose)continue;
    const {x,z}=g.pose;
    if(level.job!=='open'){
      c.fillStyle='#ef956855';c.beginPath();c.moveTo(pos(x),pos(z));
      for(const edge of level.sightFan(g))c.lineTo(pos(edge.x),pos(edge.z));
      c.closePath();c.fill();
    }
    c.fillStyle='#fa9c78';c.fillRect(pos(x)-2,pos(z)-2,4,4);
  }
  c.fillStyle='#8af2d7';c.save();c.translate(pos(p.x),pos(p.z));c.rotate(p.yaw);
  c.beginPath();c.moveTo(0,-5);c.lineTo(3.8,3.5);c.lineTo(-3.8,3.5);c.fill();c.restore();
}
export function studioVisit({$,walk,getPeople,resetKeys,pay}){
  let level,streetPose,outside,receipt='',timer=0;
  const button=$('studio-use'),actionLabel=$('studio-action'),info=$('studio-info');
  const set=(el,txt)=>{if(el.textContent!==txt)el.textContent=txt;};
  function close(){
    const complete=level.job==='carry';
    if(complete){pay(65);receipt=level.site.job+' complete · $65 earned';timer=5;}
    level.dispose();level=null;walk.setInterior(null);Object.assign(walk.guest,streetPose);
    document.body.classList.remove('in-studio');resetKeys();outside=null;
  }
  function use(){
    if(!walk.guest)return;
    if(level){
      const action=level.action(walk.guest);
      if(action==='exit')close();else if(action)level.use(action);
    }else if(outside){
      streetPose={...walk.guest};level=loadStudio(outside,getPeople());
      Object.assign(walk.guest,level.lobby);walk.setInterior(level);resetKeys();
      document.body.classList.add('in-studio');outside=null;
    }
  }
  button.onclick=use;
  function street(p,dt,allowed){
    outside=allowed&&p?nearDoor(p):null;
    button.hidden=!outside;
    if(outside)set(actionLabel,'Enter '+outside.name);
    timer=Math.max(0,timer-dt);info.hidden=!(timer&&p);
    if(timer)set($('studio-objective'),receipt);
  }
  function draw(dt,renderer,camera){
    const p=walk.guest;
    walk.draw(dt);level.tick(dt,p);
    // A catch moves the character to reception. Align the lens during this frame.
    if(p.x===level.lobby.x&&p.z===level.lobby.z)walk.draw(0);
    getPeople().drawDriver(p,dt);
    const action=level.action(p),site=level.site;
    const labels={exit:level.job==='carry'?'Deliver and exit':'Leave building',accept:'Start '+site.job,take:'Collect '+site.item};
    button.hidden=!action;if(action)set(actionLabel,labels[action]);
    set($('studio-room'),site.rooms[roomAt(p.x,p.z)]);
    const hint=level.job==='open'?'Explore freely. Start '+site.job+' in Reception.':
      level.job==='seek'?'Find the '+site.item+' in '+site.rooms[site.target]+'.':'Carry the '+site.item+' back to Reception.';
    set($('studio-objective'),level.note||hint);info.hidden=false;
    $('studio-alert').hidden=!['seek','carry'].includes(level.job);$('studio-alert').value=level.alert;
    plan($('studio-plan'),level,p);
    renderer.render(level.scene,camera);
  }
  return {get level(){return level;},use,street,draw};
}
