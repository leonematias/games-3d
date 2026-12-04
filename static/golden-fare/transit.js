import * as T from 'three';
import {canvasTexture} from './city.js';
import {seatAnchor} from './cabin-people.js';
import {wheelSupport} from './curb-support.js';
import {boardingPhase,dwellSeconds,busDestination} from './bus-service.js';
import {axleFootprint} from './contact-shadows.js';

function destination(route,title){
  const texture=canvasTexture(512,80,g=>{
    g.fillStyle='#1e2725';g.fillRect(0,0,512,80);
    g.fillStyle='#ffcb68';g.textBaseline='middle';g.font='bold 51px monospace';
    g.fillText(route,8,42,80);g.font='bold 37px sans-serif';g.fillText(title,91,42,410);
    g.fillStyle='rgba(0,0,0,.28)';
    for(let x=0;x<512;x+=4)g.fillRect(x,0,1,80);
    for(let y=0;y<80;y+=4)g.fillRect(0,y,512,1);
  });
  return new T.MeshBasicMaterial({map:texture});
}
const sideSign=canvasTexture(512,64,g=>{
  g.fillStyle='#e8dfbf';g.fillRect(0,0,512,64);g.fillStyle='#235952';
  for(let i=0;i<3;i++)g.fillRect(10+i*10,12+i*7,28,5);
  g.font='600 26px sans-serif';g.textBaseline='middle';g.fillText('SAN PALOMA TRANSIT',65,34);
});
export function transitFleet(scene,source,buses,occupants){
  const byBus=new Map(),paints=new Map(),fleetMark=new T.MeshLambertMaterial({map:sideSign});
  const accent=new T.MeshStandardMaterial({color:'#d7ae64',metalness:.29,roughness:.42});
  const matrix=new T.Matrix4(),world=new T.Object3D();
  const commuter=new T.Object3D(),shade=new T.Color();
  function seated(coach,line){
    const seed=parseInt(line,10)||1;
    const cast=occupants.riders.map(person=>{
      const batch=new T.InstancedMesh(person.geometry,person.material,16);
      batch.name='Seated transit passengers';batch.count=0;
      return batch;
    });
    let i=0;
    for(let row=0;row<9;row++)for(const side of [-1,1]){
      const x=side*.83,z=-3.637+row;i++;
      if(side===1&&row===4)continue; // Center door
      if((row*3+side+seed)%4===0)continue;
      const k=row+seed+(side+1)*2+Math.floor(row/3);
      const riders=cast[k%3],index=riders.count++;
      const height=.97+.075*Math.sin(i*7+seed);
      commuter.position.set(x,1.02+.86*height,z-.02);
      commuter.rotation.y=.34*Math.sin(k*3.7);
      commuter.scale.setScalar(height);commuter.updateMatrix();
      riders.setMatrixAt(index,commuter.matrix);
      riders.setColorAt(index,shade.set(['#ce7459','#5d9395','#ddac58','#42719a','#a34d63','#658161','#d2b89f'][(i+seed)%7]));
    }
    commuter.rotation.y=0;
    const driver=occupants.operator.clone();driver.position.set(...seatAnchor.bus);
    coach.add(driver,...cast);
  }
  const lens=new T.SphereGeometry(1,12,8),signalFinish=new T.MeshBasicMaterial();
  const dark=new T.Color('#955128'),lit=new T.Color('#ffbd42');
  function lamps(coach){
    const mesh=new T.InstancedMesh(lens,signalFinish,6);
    mesh.name='Coach turn signals';mesh.instanceMatrix.setUsage(T.StaticDrawUsage);
    let i=0;
    for(const side of [-1,1]){
      // Front fascia, top of the rear cluster, and a curbside repeater.
      for(const [x,y,z,w,h,d] of [[1.07,.89,-5.969,.074,.045,.030],
        [1.035,1.18,5.922,.061,.049,.022],[1.251,1.05,-3.29,.018,.045,.098]]){
        commuter.position.set(x*side,y,z);commuter.scale.set(w,h,d);commuter.updateMatrix();
        mesh.setMatrixAt(i,commuter.matrix);mesh.setColorAt(i++,dark);
      }
    }
    coach.add(mesh);return mesh;
  }
  for(const car of buses){
    const root=new T.Group(),coach=source.clone(true),wheels=[];
    const leaves=[0,1].map(i=>coach.getObjectByName('EntryLeaf'+i));
    root.name='City bus '+car.line;root.add(coach);scene.add(root);root.visible=false;
    seated(coach,car.line);
    const indicators=lamps(coach);let stopLight;
    const board=destination(car.line,busDestination(car));
    function placard(w,h,mat,x,y,z,yaw){
      const item=new T.Mesh(new T.PlaneGeometry(w,h),mat);item.position.set(x,y,z);item.rotation.y=yaw;coach.add(item);
    }
    placard(2.10,.37,board,0,2.84,-5.999,Math.PI);
    for(const side of [-1,1]){
      placard(2.6,.34,fleetMark,side*1.261,1.25,2.20,side*Math.PI/2);
      placard(side<0?9.4:4.50,.077,accent,side*1.262,1.05,side<0?0:3.05,side*Math.PI/2);
    }
    coach.traverse(o=>{if(o.isMesh){
        o.castShadow=o.material!==occupants.operator.material&&o.material!==occupants.riders[0].material;
        o.receiveShadow=true;
        if(o.material.name==='glass'){o.material.opacity=.32;o.castShadow=false;}
        if(o.material.name==='brake'){stopLight??=o.material.clone();stopLight.emissive.setHex(0xce2015);o.material=stopLight;}
        if(o.material.name==='paint'){
          if(!paints.has(car))paints.set(car,o.material.clone());
          o.material=paints.get(car);
        }
      }
      if(o.name.startsWith('Wheel_'))wheels.push(o);
    });
    for(const w of wheels){root.attach(w);w.rotation.order='YXZ';}
    const axles=wheels.map(w=>w.position.clone());
    byBus.set(car,{root,coach,leaves,wheels,axles,indicators,stopLight,phase:0,footprint:axleFootprint(axles)});
  }
  function draw(car,ground,shade,time){
    const vehicle=byBus.get(car),{root,coach,wheels,axles}=vehicle;root.visible=true;
    const phase=car.litSide||0;
    if(phase!==vehicle.phase){
      for(let i=0;i<6;i++)vehicle.indicators.setColorAt(i,phase===(i<3?-1:1)?lit:dark);
      vehicle.indicators.instanceColor.needsUpdate=true;vehicle.phase=phase;
    }
    if(vehicle.stopLight)vehicle.stopLight.emissiveIntensity=car.braking?1.32:.055;
    const elapsed=boardingPhase(car,time);
    const open=elapsed===null?0:T.MathUtils.smoothstep(Math.min(elapsed,dwellSeconds-elapsed),.16,.85);
    vehicle.leaves.forEach((leaf,i)=>{leaf.rotation.y=(i?1:-1)*open*1.43;});
    wheelSupport(car.x,car.z,car.yaw,axles,ground);
    root.position.set(car.x,0,car.z);root.rotation.y=-car.yaw;
    coach.rotation.x=ground.pitch+(car.pitch||0);coach.rotation.z=ground.roll+(car.roll||0);coach.position.y=ground.height;
    for(let i=0;i<wheels.length;i++){
      wheels[i].position.y=axles[i].y+ground.wheels[i];wheels[i].rotation.x=-(car.travel||0)/axles[i].y;
      wheels[i].rotation.y=axles[i].z<0?-(car.wheelSteer||0):0;
    }
    world.position.set(car.x,ground.height,car.z);world.rotation.set(ground.pitch,-car.yaw,ground.roll,'YXZ');
    world.updateMatrix();matrix.copy(world.matrix);shade(matrix,vehicle.footprint,car.yaw);
  }
  return {paints,previewModel:byBus.values().next().value?.root,begin(){for(const v of byBus.values())v.root.visible=false;},draw};
}
