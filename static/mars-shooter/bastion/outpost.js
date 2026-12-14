import {wreckage} from './damage.js';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {lanePoint} from '../spaceport.js';

export async function textures(){
  const loader=new THREE.TextureLoader();
  return Promise.all(['sky','rock','deck'].map(async name=>{
    const map=await loader.loadAsync(new URL('./'+name+'.jpg',import.meta.url).href);
    map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;
    if(name==='sky'){
      // The panorama is folded at the azimuth boundary. Avoid sampling
      // a coarse mip from the discontinuous UV derivative at the fold.
      map.generateMipmaps=false;map.minFilter=THREE.LinearFilter;map.anisotropy=1;
    }else map.wrapS=map.wrapT=THREE.RepeatWrapping;
    return map;
  }));
}

// Keep the combat footprint intact. Put gantries behind the firing line,
// break the rails at the ramp axes, and batch the repeated fittings.
export function dressWall(scene,world,deck){
  const fort=world.colony;
  const steel=new THREE.MeshStandardMaterial({color:0x1d2b33,metalness:.68,roughness:.5});
  const worn=new THREE.MeshStandardMaterial({color:0xe8ddd7,map:deck,metalness:.28,roughness:.67,emissive:0x669cc5,emissiveMap:deck,emissiveIntensity:.31});
  const rim=new THREE.MeshStandardMaterial({color:0x80543b,metalness:.58,roughness:.45});
  const cyan=new THREE.MeshBasicMaterial({color:0x76ffff,toneMapped:false});
  const amber=new THREE.MeshBasicMaterial({color:0xff9d41,toneMapped:false});
  const red=new THREE.MeshStandardMaterial({color:0x762018,roughness:.84});
  cyan.color.setRGB(.108,1.87,2.45);
  const debris=wreckage(fort,deck),sections=[],lamps=[];
  const pieces=new Map();
  let batch=pieces;
  function bake(parts,parent){
    for(const [material,geos] of parts){
      const mesh=new THREE.Mesh(mergeGeometries(geos),material);
      mesh.receiveShadow=true;mesh.castShadow=!material.isMeshBasicMaterial;
      parent.add(mesh);geos.forEach(g=>g.dispose());
    }
  }
  for(let side=0;side<4;side++){
    const angle=-side*Math.PI/2;
    function add(m,geo,x,y,z){
      if(!batch.has(m))batch.set(m,[]);
      batch.get(m).push(geo.translate(x,y,z).rotateY(angle));
    }
    function box(m,x,y,z,w,h,b,tilt=0){add(m,new THREE.BoxGeometry(w,h,b).rotateZ(tilt),x,y,z);}
    // Damaged sections pivot from their surviving support.
    function hinge(stage,x,y,z,tilt){
      const pivot=new THREE.Group(),assembly=new THREE.Group();
      const pos=new THREE.Vector3(x,y,z).applyAxisAngle(new THREE.Vector3(0,1,0),angle);
      fort.root.add(pivot);pivot.position.copy(pos);pivot.add(assembly);assembly.position.copy(pos).negate();
      const axis=new THREE.Vector3(0,0,1).applyAxisAngle(new THREE.Vector3(0,1,0),angle);
      batch=new Map();
      sections.push({stage,pivot,axis,tilt});
      return ()=>{bake(batch,assembly);batch=pieces;};
    }
    for(let i=-5;i<=5;i++){
      const x=i*4;
      // Replace the plain edge with recessed light bars and dark coping.
      box(steel,x,5.2,-21.86,3.994,.41,.41);
      box(worn,x,5.42,-21.86,3.94,.047,.42);
      box(steel,x,5.445,-21.86,1.78,.02,.2);
      box(cyan,x,5.46,-21.86,1.58,.022,.08);
      box(cyan,x,5.25,-21.645,.75,.032,.028);
      box(worn,x,5.056,-19.97,3.985,.018,3.4);
      for(const sign of [-1,1]){
        box(steel,x+sign*1.89,5.076,-19.97,.064,.025,3.4);
        box(rim,x+sign*1.79,5.075,-19.97,.028,.018,3.4);
      }
      if(i!==0&&Math.abs(i)<5){
        box(steel,x,5.54,-17.98,.093,1.04,.1);
        for(const h of [5.43,5.95])box(rim,x, h,-17.98,3.99,.062,.062);
        box(cyan,x,5.1,-18.28,1.1,.05,.06);
      }
      const gate=fort.gates[side]&&i===-2;
      if(gate)batch=new Map();
      box(worn,x,2.4,-22.16,3.8,4.57,.14);
      box(steel,x,4.62,-22.33,3.9,.29,.45);
      box(amber,x,4.64,-22.56,.82,.08,.04);
      box(steel,x+1.85,2.35,-22.32,.27,4.62,.52);
      if(Math.abs(i)===2||Math.abs(i)===4){
        box(red,x,3.41,-22.48,1.28,2.56,.04);
        for(const sign of [-1,1])for(let k=0;k<2;k++)box(rim,x+sign*.21,3.8-.34*k,-22.51,.52,.09,.03,sign*.5);
      }
      if(gate){bake(batch,fort.gates[side].children[0]);batch=pieces;}
    }
    // A buttressed outer wing on the left frames each view from the wall.
    // Keep all structures outside the +/-14 m attack corridors.
    const span=side%2?6:8;
    for(let i=0;i<span;i++){
      const z=-25-i*4;
      box(steel,-20.5,2.15,z,3.96,5.33,3.992);
      box(worn,-18.46,2.1,z,.16,4.73,3.87);
      box(steel,-18.33,4.57,z,.45,.52,4);
      box(steel,-18.4,1.87,z+1.83,.88,5.41,.38,-.12);
      box(rim,-18.31,3.03,z+.93,.13,3.14,.24);
      box(steel,-20.5,4.92,z,4.31,.22,3.95);
      box(amber,-18.32,4.1,z,.18,.074,.86);
      box(cyan,-18.07,4.66,z,.14,.165,2.06);
      for(const h of [5.34,5.95])box(steel,-18.57,h,z,.105,.1,4);
      for(const dz of [-1.9,0])box(steel,-18.57,5.47,z+dz,.114,1.14,.134);
    }
    for(const [sign,z] of [[-1,-22-4*span],[1,-54-side*1.75]]){
      const x=sign*20.4;
      for(let k=0;k<5;k++){
        const b=7-k*.58;
        box(k%2?steel:worn,x,.55+k*1.17,z,b,1.24,b);
        for(const off of [-1,1]){
          box(steel,x+off*b*.385,.55+k*1.17,z+b*.5,.47,1.31,.39,off*.225);
          box(steel,x+b*.5,.55+k*1.17,z+off*b*.385,.38,1.31,.49);
        }
      }
      const close=hinge(sign<0?[4,2,3,3][side]:4,x+sign*2.38,5.84,z,sign*.62);
      box(steel,x,5.96,z,6.21,.6,6.21);
      box(worn,x,6.33,z,5.87,.27,5.87);
      for(let j=-1;j<=1;j++){
        box(cyan,x+j*1.7,6.02,z+3.12,1.15,.23,.064);
        box(cyan,x-sign*3.12,6.02,z+j*1.7,.064,.23,1.15);
      }
      const pad=new THREE.CylinderGeometry(1.74,2.06,.72,16);
      add(steel,pad,x,6.78,z);
      box(worn,x,7.62,z,3.31,1.24,2.95);
      box(steel,x,8.29,z,3.68,.26,3.13);
      for(const dir of [-1,1]){
        box(steel,x+dir*1.64,7.52,z,.68,.8,2.15);
        box(cyan,x+dir*.75,7.83,z+1.49,1.18,.16,.075);
        add(steel,new THREE.CylinderGeometry(.135,.205,4.69,10).rotateX(-1.27),x+dir*.74,8.34,z-3.11);
        box(steel,x+dir*1.28,8.82,z+.47,.075,2.65+(dir+1)*.95,.082);
        box(amber,x+dir*1.28,10.2+(dir+1)*.475,z+.47,.136,.15,.136);
      }
      for(let j=0;j<6;j++){
        box(steel,x-1.29+.52*j,7.28,z+1.51,.29,.056,.19);
        box(steel,x+sign*1.57,7.43,z-1.02+.38*j,.28,.48,.112);
      }
      close();
      // Banks of staggered baffles leading away into the foothills.
      for(let j=0;j<7;j++){
        const px=x+sign*(4+j*3.65),pz=z-3.1-j*1.35;
        box(steel,px,1.35,pz,4.15,3.89,2.86);
        box(worn,px,2.82,pz+1.44,3.65,.85,.18);
        box(cyan,px,2.86,pz+1.56,1.18,.12,.08);
      }
    }
    // Severed carrier frame and an abandoned bank of cooling fins.
    for(let k=0;k<3;k++){
      const x=19.9+k*2.6,z=-35-side*2;
      box(steel,x,.62,z,2.56,1.47,5.1,.18*k);
      box(rim,x,1.46,z,2.26,.43,4.85,.13*k);
      for(let i=0;i<8;i++)box(steel,x-.83+i*.23,1.84+k*.12,z,.095,1.52,1.86,-.46-.21*k);
    }
    // Handrails leave a low central sightline above each approach.
    for(const sign of [-1,1]){
      for(let i=0;i<7;i++){
        if(sign===1&&i<2)continue;
        const x=sign*(2.1+i*2.6);
        const close=i===0||i===4?hinge(i===0?4:3,x,5.41,-21.88,-sign*.26):null;
        box(steel,x,5.7,-21.88,.124,.59,.13,-sign*.096);
        box(steel,x+sign*1.3,5.95,-21.88,2.61,.13,.138);
        box(rim,x+sign*1.3,6.024,-21.88,2.58,.025,.105);
        box(cyan,x,5.82,-21.792,.046,.084,.052);
        box(worn,x,5.61,-21.792,.104,.258,.05);
        close?.();
      }
    }
    // Corner watch posts and the cantilever above the left sentry.
    for(const x of [-15,-8]){
      box(steel,x,6.76,-18.18,.28,3.56,.32);
      box(worn,x,6.75,-18.34,.38,3.46,.12);
      box(steel,x,8.5,-20,.33,.25,4.4);
      box(rim,x,6.45,-18.56,.18,1.1,.12);
      box(steel,x,9.5,-18.18,.06,2.2,.065);
      box(amber,x,10.62,-18.18,.094,.17,.094);
    }
    const brokenRoof=hinge([4,2,3,3][side],-8,8.6,-20,.29);
    box(worn,-11.5,8.67,-20,8.4,.18,4.55);
    for(let i=0;i<6;i++){
      const x=-15+i*1.4;
      box(steel,x,8.44,-20,.14,.4,4.68);
      box(steel,x,8.28,-22.22,1.48,.32,.38);
      box(cyan,x,8.24,-22.43,.84,.07,.035);
      box(cyan,x,8.09,-21.95,.84,.05,.14);
      box(steel,x,8.98,-18.5,1.58,.14,.14,(i%2?.54:-.54));
    }
    box(steel,-11.5,9.4,-18.5,8.65,.13,.13);
    brokenRoof();
    box(red,-11.5,7.5,-18.35,2.3,1.99,.055);
    for(let k=0;k<3;k++)for(const sign of [-1,1])box(rim,-11.5+sign*.33,7.86-.32*k,-18.4,.78,.12,.03,sign*.49);
  }
  bake(pieces,fort.root);
  for(let side=0;side<4;side++){
    const [x,z]=lanePoint(side,-11,21);
    const lamp=new THREE.PointLight(0x39deff,28,9,1.6);
    lamp.position.set(x,fort.deck+2.75,z);scene.add(lamp);lamps.push(lamp);
  }
  let prior=-1;
  return (time,damage)=>{
    if(prior!==damage){
      prior=damage;
      debris(damage);
      for(const {stage,pivot,axis,tilt} of sections)pivot.quaternion.setFromAxisAngle(axis,damage>=stage?tilt:0);
    }
    const alarm=.5+.5*Math.sin(time*5.8);
    lamps.forEach((lamp,i)=>{
      const red=damage>=[4,2,3,3][i];
      lamp.color.setHex(red?0xff2510:0x39deff);
      lamp.intensity=fort.outage?0:red?12+alarm**4*84:33;
    });
    cyan.color.setRGB(.07,1.65,2.65).multiplyScalar(fort.outage?.015:damage>=3?.45+.39*alarm:1);
  };
}
