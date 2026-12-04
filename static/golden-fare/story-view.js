import * as T from 'three';
import {seatAnchor} from './cabin-people.js';
import {rig} from './city-stories.js';

// Both hero cars reuse the detailed vehicle assets, with distinct finishes and real indicators.
export function storyVehicles(scene,taxi,sedan,seated,drivers){
  function vehicle(source,paint){
    const root=source.clone(true),wheels=[],signals=[];
    root.traverse(o=>{
      if(o.name.startsWith('Wheel')&&o.isMesh)wheels.push(o);
      if(o.isMesh&&(o.name==='Paint'||o.material.name.toLowerCase()==='paint')){
        o.material=o.material.clone();o.material.color.set(paint);
      }
    });
    const lens=new T.BoxGeometry(.21,.095,.055);
    for(const side of [-1,1]){
      const material=new T.MeshBasicMaterial({color:0x704426});
      for(const z of [-2.19,2.2]){
        const lamp=new T.Mesh(lens,material);lamp.position.set(side*.74,.76,z);root.add(lamp);
      }
      signals.push(material);
    }
    root.visible=false;scene.add(root);return {root,wheels,signals};
  }
  const val=vehicle(taxi,'#2987aa'),picture=vehicle(sedan,'#9c496c');
  const passenger=seated[1].clone();
  passenger.position.set(.375,.715,.53);val.root.add(passenger);
  for(const [car,model] of [[val,drivers[0]],[picture,drivers[2]]]){
    const driver=model.clone();driver.position.set(...(car===val?seatAnchor.cab:seatAnchor.sedan));car.root.add(driver);
  }
  return (skill,actor,time)=>{
    val.root.visible=!!actor&&skill==='race';picture.root.visible=!!actor&&skill==='tail';
    if(!actor)return;
    const model=skill==='race'?val:picture;
    model.root.position.set(actor.x,.015,actor.z);model.root.rotation.y=-actor.yaw;
    model.wheels.forEach(w=>w.rotation.x=-actor.travel/.32);
    model.signals.forEach((m,i)=>m.color.setHex(actor.signal===(i?1:-1)&&time% .7<.38?0xffbf4c:0x704426));
  };
}

export function filmMonitor(renderer,scene,frame){
  const lens=new T.PerspectiveCamera(rig.fov,16/9,.25,200);
  return function draw(cab,enabled){
    if(frame.hidden===enabled)frame.hidden=!enabled;
    if(!enabled)return;
    const box=frame.getBoundingClientRect(),width=renderer.domElement.clientWidth,height=renderer.domElement.clientHeight;
    lens.aspect=box.width/box.height;lens.updateProjectionMatrix();
    const leftX=-Math.cos(cab.yaw),leftZ=-Math.sin(cab.yaw);
    lens.position.set(cab.x-rig.boom*leftX,rig.height,cab.z-rig.boom*leftZ);
    lens.lookAt(lens.position.x+leftX,rig.height+Math.tan(rig.pitch),lens.position.z+leftZ);
    renderer.setViewport(box.left,height-box.bottom,box.width,box.height);
    renderer.setScissor(box.left,height-box.bottom,box.width,box.height);renderer.setScissorTest(true);
    const shadows=renderer.shadowMap.autoUpdate;renderer.shadowMap.autoUpdate=false;
    renderer.render(scene,lens);renderer.shadowMap.autoUpdate=shadows;
    renderer.setScissorTest(false);renderer.setViewport(0,0,width,height);
  };
}
