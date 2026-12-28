import * as T from 'three';
import {pi,V} from '../navidad/mesh.js';
import {level} from './upperPlan.js';
import {rearX} from './walk.js';
import {wardrobe,screens,barbecue,garden,washing,sinks,bedtime} from './activities.js';

const $=id=>document.getElementById(id);
// Approach point, facing, close-up camera, object centre and tap volume.
const places={
  wardrobe:{stand:[.41,.961],yaw:-pi/2,eye:[1.33,1.1,1.02],at:[-.24,.886,.95],size:[.44,1.91,1.02],fov:56},
  laptop:{stand:[-3.68,-.935],yaw:-pi/2,eye:[-4.25,1.194,-.807],at:[-4.85,.883,-.935],size:[.42,.34,.48],fov:43},
  tv:{stand:[-7.75,.19],yaw:-2.17,eye:[-7.57,1.43,1.061],at:[rearX(-5.599),1.26,.253],size:[.59,.48,.59],fov:39},
  grill:{stand:[rearX(-8.531),-1.89],yaw:-pi/2,eye:[rearX(-7.92),1.39,-1.54],at:[rearX(-9.32),1.005,-1.89],size:[.68,1.55,1.18],fov:53},
  water:{stand:[rearX(-7.16),.56],yaw:pi/2,eye:[rearX(-7.61),1.43,-.96],at:[rearX(-6.57),.705,.516],size:[.71,1.12,1.67],fov:53},
  sleep:{stand:[2.806,1.31],yaw:pi/2,eye:[3.38,level+2.19,2.54],at:[4.09,level+.55,1],size:[2,.91,1.58],fov:49}
};
for(const [name,[x,y,z,yaw]] of Object.entries(sinks)){
  const s=Math.sin(yaw),c=Math.cos(yaw),d=name==='shared'?.601:name==='suite'?.595:.527;
  places[name]={stand:[x-d*s,z-d*c],yaw,eye:[x-.54*s+.69*c,y+1.394,z-.54*c-.69*s],
    at:[x-.115*s,y+.918,z-.115*c],size:[.57,.7,.57],fov:50};
}
for(const place of Object.values(places)){
  place.hit=new T.Box3().setFromCenterAndSize(V(...place.at),V(...place.size));
}
const options={hall:['wardrobe'],office:['laptop'],kitchen:['tv'],patio:['grill','water'],
  bath:['bath'],shared:['shared'],suite:['suite'],master:['sleep']};
const labels={laptop:'la laptop',tv:'la tele',grill:'la parrilla'};

export function interactions(scene,rooms,yard,kid,go,cancel,ring){
  const hero=kid.root,doors=wardrobe(rooms[1],hero),display=screens(rooms);
  const fire=barbecue(yard),pour=garden(yard),wash=washing(scene),sleep=bedtime(rooms[5]);
  let time=0,elapsed=0,focus='',pending='',available=[],claim=false;
  const state={sword:false,laptop:false,tv:false,grill:false,watered:false,washed:false};
  const buttons=[$('use'),$('second')];
  function leave(){
    sleep(false,kid,0);
    pending=focus='';claim=false;
    document.body.classList.remove('using','sleeping');
  }
  function label(id){
    if(id==='wardrobe')return focus===id?state.sword?'Guardar la espada':'Agarrar la espada':'Abrir el placard';
    if(id==='sleep')return 'Dormir';
    if(id==='water')return 'Regar las plantas';
    if(sinks[id])return 'Lavarme las manos';
    return (state[id]?'Apagar ':'Prender ')+labels[id];
  }
  function use(i){
    const id=available[i];
    if(!id||buttons[i].disabled||pending)return;
    if(!focus){
      const {stand}=places[id];
      go(...stand);
      pending=id;
    }else if(id==='wardrobe'){
      state.sword=!state.sword;claim=state.sword;elapsed=0;
      if(claim)ring();
    }else trigger(id);
  }
  function trigger(id){
    elapsed=0;
    if(labels[id])state[id]=!state[id];
    document.body.classList.add('using');
    document.body.classList.toggle('sleeping',id==='sleep');
    $('leave').textContent=id==='sleep'?'Despertarme':id==='wardrobe'?'Cerrar el placard':'Volver';
  }
  function arrive(){
    if(!pending)return;
    const [x,z]=places[pending].stand;
    if(Math.hypot(x-hero.position.x,z-hero.position.z)>.055){leave();return}
    focus=pending;pending='';
    trigger(focus);
  }
  buttons.forEach((button,i)=>button.onclick=()=>use(i));
  $('leave').onclick=cancel;
  addEventListener('keydown',e=>{
    if(e.repeat||e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.code==='Escape'&&(focus||pending))cancel();
    if(e.code==='KeyF'||e.code==='KeyG')use(e.code==='KeyF'?0:1);
  });
  function tap(ray){
    const i=available.findIndex(id=>ray.intersectsBox(places[id].hit));
    if(i!==-1)use(i);
    return i!==-1||!!focus;
  }
  function frame(dt,room,camera,carrying){
    time+=dt;elapsed+=dt;
    const watering=focus==='water',washing=!!sinks[focus],bed=focus==='sleep';
    const busy=watering&&elapsed<4.9||washing&&elapsed<3.8;
    if(watering&&elapsed>=4.6)state.watered=true;
    if(washing&&elapsed>=3.5)state.washed=true;
    available=bed?[]:focus?[focus]:pending?[]:options[room]||[];
    buttons.forEach((button,i)=>{
      const id=available[i];
      button.hidden=!id;
      if(!id)return;
      button.disabled=busy||focus==='wardrobe'&&elapsed<.54;
      const text=busy?(washing?'Lavando…':'Regando…'):label(id);
      if(button.lastChild.textContent!==text)button.lastChild.textContent=text;
    });
    $('leave').hidden=!focus;
    if(available.length)$('hint').hidden=true;
    display(time,state);fire(time,state.grill);
    if(focus){
      const {eye,at,yaw,fov}=places[focus];
      hero.rotation.y=claim?.22:yaw;
      hero.visible=bed||washing||watering||claim;
      const portrait=camera.aspect<.8;
      const view=claim?[.57,1.37,3.08]:eye;
      const aim=claim?[.33,.825,.96]:at;
      camera.position.set(...view);camera.lookAt(...aim);
      const fit=bed?1.26:watering?1.12:focus==='wardrobe'?.58:1.05;
      camera.fov=claim?(portrait?64:52):Math.max(fov,360/pi*Math.atan(Math.tan(fov*pi/360)*fit/camera.aspect));
      if(bed&&portrait){
        camera.position.set(2.82,level+2.09,1.23);camera.lookAt(...at);camera.fov=73;
      }
    }
    const model=hero.children.find(o=>o.visible);
    if(!bed)model.position.set(0,0,washing?Math.hypot(hero.position.x-sinks[focus][0],hero.position.z-sinks[focus][2])-.416:0);
    pour(watering?elapsed:-1,state.watered,kid);
    wash(focus,elapsed,kid);sleep(bed,kid,time);
    doors(dt,focus==='wardrobe',state.sword,kid,!carrying&&!washing&&!watering&&!bed,bed);
  }
  return {frame,leave,arrive,tap,
    get focused(){return !!focus},
    get pending(){return !!pending},
    get watering(){return focus==='water'&&elapsed<4.9},
    get wash(){return !!sinks[focus]&&elapsed<3.8},
    get raise(){
      if(focus==='water')return elapsed<4.9?[-.19,1.045,.356]:null;
      return state.sword&&!sinks[focus]&&focus!=='sleep'?[-.255,.787,.235]:null;
    },
    state:()=>({...state,focus,pending,elapsed})};
}
