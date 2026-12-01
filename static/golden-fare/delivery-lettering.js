import * as T from 'three';
import {canvasTexture} from './city.js';
import {mergeGeometries} from '../destructable-meshes/vendor/BufferGeometryUtils.js';

// Place both license plates and the two painted names in one instance batch.
export function deliveryLettering(plate){
  const atlas=canvasTexture(1024,512,c=>{
    c.clearRect(0,0,1024,512);
    c.fillStyle='#275c59';c.fillRect(0,327,1024,30);
    c.fillStyle='#b07840';c.fillRect(0,322,1024,4);
    c.drawImage(plate.map.image,64,377,896,120);
    c.textAlign='center';c.fillStyle='#234d4a';c.font='italic bold 105px Georgia';
    c.fillText('South Wharf',512,142,878);
    c.fillStyle='#b06e33';c.fillRect(143,178,738,5);
    c.fillStyle='#315953';c.font='bold 49px sans-serif';
    c.fillText('FISH   &   PROVISIONS',512,249,829);
    c.font='500 32px sans-serif';c.fillText('SAN  PALOMA',512,299);
  });
  plate.map.dispose();plate.map=atlas;plate.transparent=true;plate.alphaTest=.12;plate.depthWrite=false;
  function patch(w,h,left,top,right,bottom){
    const g=new T.PlaneGeometry(w,h),uv=g.attributes.uv;
    for(let i=0;i<uv.count;i++){
      const u=uv.getX(i),v=uv.getY(i);
      uv.setXY(i,(left+u*(right-left))/1024,1-(bottom-v*(bottom-top))/512);
    }
    return g;
  }
  const signs=[];
  for(const side of [-1,1]){
    const g=patch(2.14,.65,0,0,1024,320);
    // The measured cargo pressing slopes inward by 75 mm per metre of height.
    g.rotateY(side*Math.PI/2);g.rotateZ(side*Math.atan(.075));
    g.translate(side*.9814,1.84,.87);signs.push(g);
    // Separate the print at the cab door and sliding load door. The cab tapers
    // toward the front wheel while the cargo wall has a constant section.
    for(const [z0,z1] of [[-2.03,-1.1],[-1.083,-.91],[-.881,.77],[.79,2.79]]){
      const strip=patch(z1-z0,.137,2,321,1022,359);
      strip.rotateY(side*Math.PI/2);strip.translate(side*1.028,1.10,(z0+z1)/2);
      const pos=strip.attributes.position;
      for(let i=0;i<pos.count;i++){
        const taper=Math.max(0,-pos.getZ(i)-1.11)*.031;
        pos.setX(i,side*(1.028-taper));
      }
      signs.push(strip);
    }
  }
  const front=patch(.497,.109,65,378,959,496),rear=front.clone();
  front.rotateY(Math.PI);front.translate(0,.487,-3.015);rear.translate(0,.806,2.977);
  signs.push(front,rear);const geometry=mergeGeometries(signs);signs.forEach(g=>g.dispose());
  return {geometry,material:plate};
}

// Molded condenser cover with an intake insert, exhaust fan, and rubber mounts.
export function reeferUnit(rounded){
  const unit=new T.Group(),shell=new T.MeshStandardMaterial({color:'#d8d9cd'}),
    dark=new T.MeshStandardMaterial({color:'#2c3635'}),metal=new T.MeshStandardMaterial({color:'#929b92'});
  const add=(g,m,x,y,z)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);unit.add(o);return o;};
  const onRoof=-.56;
  for(const side of [-1,1])add(new T.BoxGeometry(.10,.082,.65),dark,side*.49,2.675,onRoof);
  add(rounded(1.39,.35,.82,.12),shell,0,2.872,onRoof);
  add(rounded(.99,.206,.025,.05),dark,0,2.857,onRoof-.428);
  for(let i=0;i<6;i++)add(new T.BoxGeometry(.925,.007,.029),metal,0,2.784+i*.028,onRoof-.443);
  const fanX=.19,fanZ=onRoof+.014;
  add(new T.CylinderGeometry(.239,.239,.012,28),dark,fanX,3.056,fanZ);
  for(let i=1;i<=3;i++){
    const ring=new T.TorusGeometry(i*.069,.0045,5,24);ring.rotateX(-Math.PI/2);
    add(ring,metal,fanX,3.066,fanZ);
  }
  for(const angle of [0,Math.PI/3,Math.PI*2/3]){
    const brace=add(new T.BoxGeometry(.46,.009,.010),metal,fanX,3.067,fanZ);
    brace.rotation.y=angle;
  }
  return unit;
}
