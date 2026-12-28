import * as THREE from 'three';
import {createBlastEffects} from '../mars-shooter/blast-effects.js';

export function createLauncherModel(){
  const launcher=new THREE.Group();
  const paint=new THREE.MeshStandardMaterial({color:0x69715a,roughness:.59,metalness:.32});
  const steel=new THREE.MeshStandardMaterial({color:0x454c4b,roughness:.46,metalness:.68});
  const rubber=new THREE.MeshStandardMaterial({color:0x262b2c,roughness:.91});
  const stripe=new THREE.MeshStandardMaterial({color:0xeeb868,roughness:.52});
  function tube(radius,length,z,material){
    const mesh=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,length,24),material);
    mesh.rotation.x=Math.PI/2;mesh.position.z=z;launcher.add(mesh);
  }
  function block(x,y,z,w,h,d,material){
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);
    mesh.position.set(x,y,z);launcher.add(mesh);return mesh;
  }
  tube(.145,.98,-.12,paint);
  for(const z of [-.59,-.56,-.48,.13,.30,.36])tube(.154,.027,z,steel);
  for(const z of [-.36,-.32])tube(.147,.02,z,stripe);
  tube(.155,.21,.23,rubber);
  block(-.065,.14,-.18,.09,.09,.3,steel);
  block(-.065,.22,-.18,.14,.083,.18,rubber);
  block(-.065,.22,-.083,.086,.044,.01,new THREE.MeshBasicMaterial({color:0x8ce1c3}));
  block(0,-.19,.13,.075,.19,.11,rubber);
  const muzzle=new THREE.Object3D();muzzle.position.z=-.64;launcher.add(muzzle);
  return {launcher,muzzle,steel};
}

export function createRockets(scene, terrain, targets, onImpact){
  const {launcher,muzzle,steel}=createLauncherModel();
  const shell=new THREE.Group();
  const casing=new THREE.Mesh(new THREE.CapsuleGeometry(.062,.25,3,10),steel);
  casing.rotation.x=Math.PI/2;shell.add(casing);
  const flame=new THREE.Mesh(new THREE.ConeGeometry(.06,.48,9),new THREE.MeshBasicMaterial({color:0xffa346}));
  flame.rotation.x=Math.PI/2;flame.position.z=.35;shell.add(flame);
  const blasts=createBlastEffects(scene,terrain);
  const shots=[],ray=new THREE.Raycaster();
  function hitAlong(from,to){
    const delta=to.clone().sub(from);ray.far=delta.length();
    ray.set(from,delta.normalize());return ray.intersectObjects(targets,false)[0];
  }
  function explode(hit){
    // Offset the flash from the struck surface so close hits light its front face.
    const normal=hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
    blasts.burst(hit.point.clone().addScaledVector(normal,.22));
    onImpact(hit.point,normal);
  }
  function launch(eye,direction,origin){
    const close=hitAlong(eye,origin);
    if(close){explode(close);return;}
    const end=eye.clone().addScaledVector(direction,130);
    const aim=hitAlong(eye,end)?.point??end;
    const mesh=shell.clone();mesh.position.copy(origin);scene.add(mesh);
    const forward=aim.clone().sub(origin).normalize();
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,-1),forward);
    shots.push({mesh,forward,age:0});
  }
  function update(dt){
    for(let i=shots.length-1;i>=0;i--){
      const shot=shots[i],start=shot.mesh.position,end=start.clone().addScaledVector(shot.forward,29*dt);
      const hit=hitAlong(start,end);shot.age+=dt;
      if(hit||shot.age>4.5){
        scene.remove(shot.mesh);shots.splice(i,1);
        if(hit)explode(hit);
      }else start.copy(end);
    }
    blasts.update(dt);
  }
  return {launcher,muzzle,launch,update};
}
