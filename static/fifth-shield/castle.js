// Three cutaway sets. Each entrance looks north, so controls stay consistent through the gates.
import * as T from 'three';
import {mergeGeometries} from '../destructable-meshes/vendor/BufferGeometryUtils.js';
import {standard,squadBanner} from '../eagle-ford/field.js';
import {momentIndex} from './story.js';

export function buildCastle(world,assets){
  const stone=new T.TextureLoader().load('/games-3d/textures/bricks_old.jpg');
  const paving=new T.TextureLoader().load('/games-3d/textures/paving_cobble.jpg');
  const marble=new T.TextureLoader().load('/games-3d/textures/marble_beige.jpg');
  for(const map of [stone,paving,marble]){
    map.wrapS=map.wrapT=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  }
  const material=(color,map=null)=>new T.MeshStandardMaterial({color,map,roughness:.88});
  const ashlar=material(0xb9b1a0,stone),slate=material(0x989992,paving),porch=material(0xcab9a1,marble);
  const beam=material(0x674a32),iron=material(0x3b403e),gilt=material(0xcbb06a),red=material(0x84382f),blue=material(0x375559);
  const clay=material(0xb5754c),linen=material(0xddd3af),char=material(0x40332a);
  const groups=[new T.Group(),new T.Group(),new T.Group()];
  groups.forEach(group=>{world.add(group);group.visible=false;});
  const [court,ward,hall]=groups;
  function block(g,mat,w,h,d,x,y,z){
    const geo=new T.BoxGeometry(w,h,d);
    if(mat.map){
      const uv=geo.attributes.uv;
      for(let f=0;f<6;f++)for(let v=0;v<4;v++){
        const i=f*4+v;
        uv.setXY(i,uv.getX(i)*(f<2?d:w)/3.2,uv.getY(i)*(f===2||f===3?d:h)/3.2);
      }
    }
    const o=new T.Mesh(geo,mat);o.position.set(x,y,z);g.add(o);return o;
  }
  function cylinder(g,mat,rt,rb,h,x,y,z,n=12){
    const o=new T.Mesh(new T.CylinderGeometry(rt,rb,h,n),mat);o.position.set(x,y,z);g.add(o);return o;
  }
  function prop(g,id,x,z,s=1,yaw=0,y=0){
    const o=assets[id].clone(true);o.position.set(x,y,z);o.rotation.y=yaw;o.scale.multiplyScalar(s);g.add(o);return o;
  }
  function cloth(g,x,z,mat){
    block(g,mat,1.7,3.35,.09,x,3.85,z);block(g,gilt,2.1,.12,.18,x,5.55,z);
    const boss=cylinder(g,gilt,.36,.36,.10,x,4.15,z+.10,4);boss.rotation.x=Math.PI/2;
  }
  function arch(g,x,z){
    for(const side of [-1,1])block(g,ashlar,1.35,4.6,2.4,x+side*4.15,2.30,z);
    const shape=new T.Shape();
    shape.moveTo(-4.85,8.3);shape.lineTo(4.85,8.3);shape.lineTo(4.85,4.5);shape.lineTo(3.55,4.5);
    shape.absarc(0,4.5,3.55,0,Math.PI,false);shape.lineTo(-4.85,4.5);shape.closePath();
    const o=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:1.8,bevelEnabled:false,curveSegments:20}),porch);
    o.position.set(x,0,z-.9);g.add(o);
  }
  function battlements(g,x){
    for(let z=-13;z>=-56;z-=2.7)block(g,ashlar,1.25,1,1.4,x,6.3,z);
  }
  for(const [i,g] of groups.entries()){
    block(g,i===2?porch:slate,31,.3,53,0,-.16,-35);
    for(const side of [-1,1]){
      block(g,i===2?porch:ashlar,1.3,i===2?10:5.8,53,side*14.25,i===2?5:2.9,-35);
      if(i!==2)battlements(g,side*14.25);
      block(g,ashlar,9.7,8,2,side*9.35,4,-53);
      cloth(g,side*6.9,-51.93,i===1?blue:red);
    }
    arch(g,0,-53);
    if(i<2){
      // A recessed doorway behind the arch gives the player a destination through it.
      for(const side of [-1,1])block(g,ashlar,.65,7.7,7.5,side*3.9,3.85,-57.1);
      block(g,ashlar,8.6,.7,8,0,7.25,-57.2);
      block(g,ashlar,13,9,.65,0,4.5,-60.5);
      for(const side of [-1,1]){
        block(g,beam,1.9,4.4,.24,side*.98,2.2,-60);
        for(const y of [.9,3.3])block(g,iron,1.9,.12,.28,side*.98,y,-59.94);
      }
    }
    for(const x of [-4.9,4.9])prop(g,'brazier',x,-49,.82);
  }
  // A moving grille makes the winch's effect visible across the court.
  const grille=new T.Group();court.add(grille);grille.position.z=-52;
  for(let i=-4;i<=4;i++)block(grille,iron,.14,6,.18,i*.76,3,0);
  for(const y of [1.1,3.2,5.4])block(grille,iron,6.7,.14,.21,0,y,0);
  const winch=new T.Group();winch.position.set(-9.55,0,-34);winch.rotation.y=.55;court.add(winch);
  block(winch,beam,2.65,.22,1.7,0,.11,0);
  for(const x of [-.91,.91])block(winch,beam,.19,1.42,.42,x,.85,0);
  const drum=new T.Group();drum.position.y=1.38;winch.add(drum);
  cylinder(drum,beam,.36,.36,1.7,0,0,0,16).rotation.z=Math.PI/2;
  for(let i=-3;i<=3;i++)cylinder(drum,linen,.38,.38,.08,i*.15,0,0,16).rotation.z=Math.PI/2;
  for(let i=0;i<3;i++)block(drum,iron,.14,1.43,.13,1.10,0,0).rotation.x=i*Math.PI/3;
  for(let i=0;i<6;i++)block(drum,beam,.42,.13,.13,1.25,.68*Math.cos(i*Math.PI/3),.68*Math.sin(i*Math.PI/3));
  const wheel=new T.Mesh(new T.TorusGeometry(.69,.055,8,32),gilt);
  wheel.rotation.y=Math.PI/2;wheel.position.x=1.1;drum.add(wheel);
  prop(court,'wagon',11.8,-37,.95,Math.PI*.45);
  for(const side of [-1,1]){
    cylinder(court,ashlar,2.8,3.3,11,side*12,5.5,-50,10);
    block(court,beam,2.7,.35,25,side*12.2,4,-36);
    for(const z of [-25,-34,-43])block(court,beam,.30,4,.32,side*11.8,2,z);
  }
  prop(ward,'well',-10.7,-32.8,1);
  prop(ward,'stall',11.8,-37.5,1.18,Math.PI*.47);
  prop(ward,'tent',-11.9,-44.6,.94,1.63);
  const water=material(0x608688);water.roughness=.32;
  block(ward,porch,1.8,.38,7.3,-12,.19,-37.4);
  block(ward,water,1.44,.04,7,-12,.39,-37.4);
  block(ward,linen,1.3,1.65,.09,-9.9,1.95,-45.7);
  block(ward,red,.21,1.65,.1,-9.9,1.95,-45.64);
  for(const z of [-23,-28,-49])prop(ward,'stall',12.8,z,.77,Math.PI*.51);
  const flare=new T.Group();ward.add(flare);flare.position.set(9.3,0,-37.5);
  const hot=new T.MeshBasicMaterial({color:0xff9b3e}),glow=new T.MeshBasicMaterial({color:0xffdf80});
  for(let i=0;i<8;i++){
    const flame=new T.Mesh(new T.ConeGeometry(.22+(i%3)*.09,1.35+(i%2)*.4,6),i%3?hot:glow);
    flame.position.set((i%4-1.5)*.40,.65,Math.floor(i/4)*.52);flare.add(flame);
  }
  block(ward,char,2.3,.14,1.5,9.4,.07,-37.3);
  const hatch=new T.Group();hatch.position.set(9.7,0,-37.6);hatch.rotation.y=-.72;ward.add(hatch);
  const shutter=new T.Group();shutter.position.set(-.83,.13,0);hatch.add(shutter);
  for(const x of [-.98,.98])block(hatch,beam,.16,2.15,.24,x,1.08,0);
  block(hatch,beam,2.1,.16,.24,0,2.15,0);
  for(let i=0;i<6;i++)block(shutter,char,.26,1.92,.12,.14+i*.28,.96,0);
  for(const y of [.47,1.45])block(shutter,iron,1.66,.10,.16,.83,y,.02);
  const droplets=new T.InstancedMesh(new T.SphereGeometry(.07,6,4),material(0x8bc8da),26);
  const drop=new T.Object3D();droplets.frustumCulled=false;ward.add(droplets);
  const jar=new T.Group();ward.add(jar);
  cylinder(jar,clay,.20,.34,.52,0,.30,0);cylinder(jar,clay,.16,.22,.14,0,.63,0);
  cylinder(jar,blue,.13,.13,.02,0,.71,0);
  const handle=new T.Mesh(new T.TorusGeometry(.20,.032,8,20,Math.PI),gilt);
  handle.position.y=.70;jar.add(handle);jar.scale.setScalar(.78);
  block(hall,red,4.8,.025,37,0,.015,-33);
  for(const side of [-1,1])block(hall,gilt,.08,.03,37,side*2.25,.026,-33);
  for(const z of [-20,-29,-38,-47]){
    for(const x of [-12.1,12.1]){
      block(hall,porch,1.8,.46,1.8,x,.23,z);
      cylinder(hall,porch,.52,.70,6.8,x,3.8,z,16);
      block(hall,gilt,1.6,.28,1.6,x,7.28,z);
      block(hall,beam,1.85,.44,10.2,x,7.6,z);
    }
    block(hall,beam,25,.5,.46,0,8.7,z);
  }
  // High ceiling stays above the follow camera; the far bay frames the surrender.
  block(hall,beam,30,.42,52,0,10.1,-35);
  block(hall,ashlar,10,7,1.1,0,3.5,-56);
  block(hall,ashlar,30,10,1,0,5,-9);
  block(hall,beam,4.6,5.4,.3,0,2.7,-9.75);
  prop(hall,'chandelier',0,-39,.88,0,6.7);
  function enemyBanner(){
    const flag=squadBanner();
    flag.traverse(part=>{if(part.material?.color?.getHex()===0xa8322c)part.material.color.setHex(0x263a3a);});
    return flag;
  }
  const garrisonFlag=enemyBanner();garrisonFlag.position.set(-4.2,0,-50.9);hall.add(garrisonFlag);
  const eagle=standard();eagle.position.set(-4.2,0,-51);hall.add(eagle);
  const pennon=enemyBanner();hall.add(pennon);pennon.scale.setScalar(1.05);
  const arms=Array.from({length:8},(_,i)=>{
    const shield=new T.Group();
    const face=cylinder(shield,i%2?blue:char,.45,.45,.09,0,0,0,14);face.scale.z=1.5;
    cylinder(shield,gilt,.08,.14,.13,0,.095,0,10);hall.add(shield);
    const side=i%2?1:-1;shield.position.set(side*5.45,0,-49.8+Math.floor(i/2)*1.55);
    return shield;
  });
  const lantern=new T.HemisphereLight(0xffe0a1,0x796b68,1.15);hall.add(lantern);
  // Batch only fixed masonry and timber. Keep short depth bands independently cullable.
  for(const set of groups){
    const batches=new Map();
    for(const mesh of set.children){
      if(!mesh.isMesh||!mesh.geometry.index||mesh.isInstancedMesh)continue;
      const key=mesh.material.uuid+'-'+Math.floor(mesh.position.z/14);
      if(!batches.has(key))batches.set(key,[]);
      batches.get(key).push(mesh);
    }
    for(const batch of batches.values()){
      if(batch.length<2)continue;
      const parts=batch.map(mesh=>{mesh.updateMatrix();return mesh.geometry.clone().applyMatrix4(mesh.matrix);});
      const geometry=mergeGeometries(parts);
      for(const part of parts)part.dispose();
      if(!geometry)continue;
      set.add(new T.Mesh(geometry,batch[0].material));
      for(const mesh of batch){set.remove(mesh);mesh.geometry.dispose();}
    }
  }
  function update(b){
    groups.forEach((g,i)=>{g.visible=b.moment.chapter===5+i;});
    if(!b.interior)return;
    const id=b.moment.id,after=k=>b.index>momentIndex(k);
    if(court.visible){
      const lift=after('winch')?1:id==='winch'?b.work/b.moment.seconds:0;
      grille.position.y=6.8*lift;drum.rotation.x=lift*4*Math.PI;
    }
    if(ward.visible){
      const elapsed=after('shutter')?(b.rescueTime??1.6):0;
      const wet=Math.min(1,elapsed*2.1);
      flare.visible=wet<1;flare.scale.y=(1-wet)*(1+.19*Math.sin(b.time*11)+.1*Math.cos(b.time*19));
      shutter.rotation.y=-1.48*T.MathUtils.smoothstep(elapsed,.25,1.25);
      droplets.visible=elapsed>0&&elapsed<.72;
      if(droplets.visible){
        for(let i=0;i<droplets.count;i++){
          const t=Math.max(0,Math.min(1,(elapsed-i*.006)/.51));
          drop.position.set(T.MathUtils.lerp(b.hero.x,9.3+Math.sin(i*2)*.57,t),
            1.05*(1-t)+2.3*t*(1-t),T.MathUtils.lerp(b.hero.z,-37.3+Math.cos(i*3)*.52,t));
          drop.scale.setScalar(t>0&&t<1?1:0);drop.updateMatrix();droplets.setMatrixAt(i,drop.matrix);
        }
        droplets.instanceMatrix.needsUpdate=true;
      }
      jar.visible=id==='water'||id==='shutter';
      if(id==='water'){jar.position.set(-9.05,.02,-32.9);jar.rotation.y=0;}
    }
    if(hall.visible){
      const raised=after('standard')?1:id==='standard'?b.work/b.moment.seconds:0;
      garrisonFlag.scale.y=Math.max(.03,1-raised);garrisonFlag.visible=raised<1;
      eagle.visible=raised>0;eagle.scale.setScalar(1.3);eagle.position.y=-2.7*(1-raised);
      const captain=b.enemies.find(e=>e.captain&&e.hp)||b.patrols.get('captain')?.[0];
      pennon.visible=!!captain;
      if(captain)pennon.position.set(captain.x+.35,0,captain.z-.28);
      arms.forEach((shield,i)=>{
        const fall=id==='surrender'?T.MathUtils.clamp((b.filmTime-.4-Math.floor(i/2)*.27)*2.5,0,1):after('surrender')?1:0;
        shield.visible=fall>0;shield.position.y=.07+.93*(1-fall*fall);
        shield.rotation.set((1-fall)*1.4,i*.66,0,'YXZ');
      });
    }
  }
  function carryJar(rig){
    rig.boneWorld('RightHand',jar.position);
    jar.position.y-=.90*jar.scale.y;jar.rotation.y=rig.model.rotation.y;
  }
  return {update,carryJar};
}
