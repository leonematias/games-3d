import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {names} from './battle.js';

export const seating=[[2,9,5,6,4],[1,0,3,7,8]];

// Reverse angle from the commander's jump seat. Keep all ten harnesses empty.
export function cabin(){
  const room=new T.Scene();
  room.background=new T.Color(0x070c14);
  const shell=new T.MeshStandardMaterial({color:0x344149,roughness:.46,metalness:.53});
  const black=new T.MeshStandardMaterial({color:0x101921,roughness:.78});
  const pad=new T.MeshStandardMaterial({color:0x724734,roughness:.7});
  const web=new T.MeshStandardMaterial({color:0xc89555});
  const light=new T.MeshBasicMaterial({color:new T.Color(1.45,2.1,2.3)});
  const amber=new T.MeshBasicMaterial({color:0xff712d});
  function box(parent,m,x,y,z,w,h,d,r=0){
    const part=new T.Mesh(r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d),m);
    parent.add(part);part.position.set(x,y,z);return part;
  }
  for(const y of [-.07,2.78])box(room,black,0,y,0,4.6,.14,8.5);
  for(let i=0;i<26;i++)box(room,shell,0,0,4-i*.32,2.4,.02,.304);
  box(room,shell,0,1.4,-4.1,4.6,3,.18);
  for(const sign of [-1,1]){
    box(room,black,sign*.51,1.15,-3.95,1,2.34,.19,.08);
    box(room,amber,sign*.98,1.31,-3.81,.023,1.76,.03);
    box(room,shell,sign*2.2,1.4,0,.18,3,8.5);
    box(room,light,sign*.84,2.59,0,.13,.05,8);
    box(room,amber,sign*.96,.024,0,.025,.02,8);
    for(let i=0;i<5;i++){
      const z=2.2-i*1.21;
      const frame=new T.Group();room.add(frame);frame.position.set(sign*1.72,0,z);
      frame.rotation.y=-sign*Math.PI/2;
      box(frame,shell,0,1.1,-.23,.98,1.95,.21,.08);
      box(frame,black,0,.49,.17,.94,.26,.84,.085);
      box(frame,pad,0,.65,.21,.88,.16,.75,.074);
      box(frame,black,0,1.23,-.04,.88,1.12,.25,.1);
      for(let j=0;j<5;j++)box(frame,pad,0,.87+j*.18,.08,.78,.17,.135,.05);
      box(frame,black,0,1.85,.039,.67,.35,.25,.09);
      for(const side of [-1,1]){
        box(frame,web,side*.23,1.21,.17,.084,1.06,.033).rotation.z=-side*.21;
        box(frame,shell,side*.155,.83,.2,.12,.14,.074,.014);
        box(frame,shell,side*.46,.8,.2,.08,.12,.85,.039);
      }
      const canvas=document.createElement('canvas');canvas.width=256;canvas.height=64;
      const ctx=canvas.getContext('2d');ctx.fillStyle='#131b22';ctx.fillRect(0,0,256,64);
      const index=seating[sign===1?1:0][i];
      ctx.fillStyle='#ffdcaa';ctx.font='bold 39px monospace';ctx.textAlign='center';
      ctx.fillText(String(index+1).padStart(2,'0')+' '+names[index].toUpperCase(),128,47);
      const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
      const label=new T.Mesh(new T.PlaneGeometry(.84,.21),new T.MeshBasicMaterial({map}));
      frame.add(label);label.position.set(0,2.21,-.14);
      box(frame,shell,.573,1.34,-.13,.09,2.7,.39);
      box(frame,shell,0,2.54,.59,.12,.12,1.73);
    }
  }
  for(let i=0;i<13;i++){
    const z=3.66-i*.61;
    box(room,black,0,2.727,z,4.44,.12,.072);
    box(room,shell,0,2.62,z,.61,.1,.55,.035);
    for(const sign of [-1,1]){
      box(room,black,sign*1.04,.004,z,.036,.012,.16);
      box(room,black,sign*1.46,2.56,z,.55,.24,.087);
      box(room,shell,sign*1.38,2.41,z,.25,.062,.1,.022);
      if(i%3===0)box(room,amber,sign*1.32,2.4,z,.086,.045,.17);
    }
  }
  for(const [z,color] of [[2.7,0xff8645],[-.6,0x98d8ff],[-3,0xff5e26]]){
    const lamp=new T.PointLight(color,9,5);lamp.position.set(0,2.3,z);room.add(lamp);
  }
  room.add(new T.HemisphereLight(0xbedfff,0x683523,1.05));
  return room;
}
