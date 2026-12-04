import * as T from 'three';
import {batch} from './mesh-parts.js';
import {canvasTexture} from './city.js';
import {parcelLX,marinaSport} from './touring-taxis.js';
import {meridianRS} from './meridian-rs.js';
import {hyperTaxi} from './hyper-taxis.js';
import {sportsTaxi} from './veloce.js';
import {carShadow,contactPlane} from './contact-shadows.js';
import {sites} from './fleet-care.js';

function sign(group,text,subtitle,w,h,x,y,z,color){
  const texture=canvasTexture(1024,192,c=>{
    c.fillStyle=color;c.fillRect(0,0,1024,192);c.fillStyle='#f4eacf';c.textAlign='center';
    c.font='700 76px sans-serif';c.fillText(text,512,95,985);
    c.font='500 36px monospace';c.fillText(subtitle,512,155,960);
  });
  const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:texture}));m.position.set(x,y,z);group.add(m);
}
export function motorShops(scene,displaySedan){
  let preview;
  const mat=color=>new T.MeshStandardMaterial({color,roughness:.68});
  const stone=mat('#a7a396'),steel=mat('#555e60'),dark=mat('#202a2b'),glazing=mat('#43606b'),warm=mat('#e9c275'),red=mat('#943c33');
  const paving=canvasTexture(384,384,c=>{
    c.fillStyle='#978e7f';c.fillRect(0,0,384,384);
    let seed=611;
    const sample=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    for(let i=0;i<11000;i++){
      c.fillStyle=sample()<.5?'#564e4438':'#e9e0cf3a';c.fillRect(sample()*384,sample()*384,1+sample()*3,1);
    }
    c.strokeStyle='#5c5851';c.lineWidth=2;
    for(let i=0;i<384;i+=96){c.beginPath();c.moveTo(0,i);c.lineTo(384,i);c.moveTo(i,0);c.lineTo(i,384);c.stroke();}
  });
  const deck=new T.MeshStandardMaterial({map:paving,roughness:.94});
  const light=new T.MeshBasicMaterial({color:0xffdfac});
  for(const site of sites){
    const dealer=site.type==='dealer',g=new T.Group(),dir=Math.sign(site.x);
    g.position.set(site.x+dir*10.9,0,site.z);g.rotation.y=-dir*Math.PI/2;
    const cube=new T.BoxGeometry(1,1,1);
    function block(material,x,y,z,w,h,d){const o=new T.Mesh(cube,material);o.position.set(x,y,z);o.scale.set(w,h,d);g.add(o);return o;}
    block(deck,0,-.15,1.1,15,.64,13.3);
    for(const x of [-6,6])for(const z of [-4,5])block(steel,x,-3,z,.65,6,.65);
    block(dealer?dark:stone,0,2.28,-2.1,13.2,4.42,5);
    block(steel,0,4.55,-.8,13.7,.25,7.9);
    block(dealer?dark:glazing,0,2,.45,12.5,3.65,.1);
    if(dealer){
      for(const x of [-6.1,-3,0,3,6.1])block(steel,x,2.1,.56,.09,3.8,.16);
    }else{
      for(const x of [-2.6,2.6]){
        block(steel,x,1.65,.62,4.6,2.9,.16);
        for(let i=0;i<14;i++)block(dark,x,.35+i*.20,.73,4.5,.033,.04);
        for(let j=0;j<3;j++)block(glazing,x-1.45+j*1.45,2.31,.756,1.13,.37,.04);
        block(red,x-2.23,.66,1.35,.16,1.05,.16);
      }
      block(red,4.5,.72,2.2,1.48,.95,.66);
      for(let i=0;i<4;i++)block(steel,4.5,.42+i*.19,2.55,1.26,.042,.04);
    }
    for(const x of [-6.15,6.15]){block(steel,x,2.1,2.65,.18,4.2,.18);block(light,x*.63,4.36,1.8,2,.035,.29);}
    sign(g,site.name.toUpperCase(),dealer?'SPORT TAXIS   /   SALES & DELIVERY':'SERVICE BAY   /   FREE FLEET REPAIRS',12.9,1.28,0,3.94,3.21,dealer?'#233e36':'#255459');
    for(const x of [-5.2,5.2])block(warm,x,.048,10.9,.11,.035,4.1);
    for(const z of [8.9,12.9])block(warm,0,.048,z,10.45,.035,.09);
    const curb=block(dealer?dark:red,0,.12,7.8,11,.21,.24);curb.castShadow=false;
    batch(g);scene.add(g);
    if(dealer){
      const turntable=new T.Group();
      turntable.position.set(0,.38,3.7);
      const disc=new T.Mesh(new T.CylinderGeometry(2.87,2.90,.21,96),dark);
      disc.position.y=-.105;turntable.add(disc);
      const band=new T.Mesh(new T.CylinderGeometry(2.89,2.892,.023,96,1,true),warm);
      band.position.y=-.103;turntable.add(band);
      for(let i=0;i<24;i++){
        const a=i*Math.PI/12,mark=new T.Mesh(cube,i%6===0?warm:steel);
        mark.position.set(2.77*Math.sin(a),.002,2.77*Math.cos(a));mark.rotation.y=a;
        mark.scale.set(.032,.003,i%6===0?.155:.075);turntable.add(mark);
      }
      batch(turntable);
      const shadow=new T.Mesh(contactPlane,carShadow);shadow.scale.set(3.24,1,5.88);
      shadow.position.y=.007;turntable.add(shadow);g.add(turntable);
      const start=.94;
      turntable.rotation.y=start;
      const models={sedan:displaySedan,parcel:parcelLX().root,marina:marinaSport().root,meridian:meridianRS().root,ion:hyperTaxi('ion').root,vxr:hyperTaxi('vxr').root,gt:sportsTaxi().root};
      for(const [id,car] of Object.entries(models)){
        if(id!=='sedan')batch(car);
        car.position.set(0,.01,0);car.visible=id==='gt';turntable.add(car);
      }
      preview={
        select(id){for(const [key,car] of Object.entries(models))car.visible=key===id;},
        rotate(dt){turntable.rotation.y=(turntable.rotation.y+dt*2*Math.PI/12)%(2*Math.PI);},
        reset(){turntable.rotation.y=start;this.select('gt');}
      };
      turntable.name='Foundry turntable';
    }
  }
  return preview;
}
