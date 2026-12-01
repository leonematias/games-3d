import * as T from 'three';

// Draw one approach into a small scissor after the new ticket has reached the screen.
// This uploads the visible buffers and canopies with the same output transform
// as the player's first street view. The clocks, cab and city simulation stay put.
const approaches=[[78.9,-343],[-64.9,-481]];
export function prepareDistrictView(renderer,scene,camera,district,index){
  const scout=camera.clone(),scissor=renderer.getScissor(new T.Vector4());
  const oldTest=renderer.getScissorTest(),viewport=renderer.getViewport(new T.Vector4());
  const oldUpdate=renderer.shadowMap.autoUpdate;
  try{
    renderer.setScissorTest(true);renderer.setViewport(0,0,32,18);renderer.setScissor(0,0,32,18);
    // Shadow casting variants are common to the approaches. Update the map once.
    renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
    {
      const [x,z]=approaches[index];
      scout.position.set(x,3.8,z+7.8);scout.lookAt(x,1.13,z-7.3);scout.updateMatrixWorld();
      district.withDetailAt(x,z,()=>renderer.render(scene,scout));
    }
  }finally{
    renderer.shadowMap.autoUpdate=oldUpdate;renderer.shadowMap.needsUpdate=true;
    renderer.setViewport(viewport);renderer.setScissor(scissor);renderer.setScissorTest(oldTest);
  }
}
