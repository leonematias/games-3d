import * as T from 'three';
import {groundHeight} from './curb-support.js';
import {carShadow,contactPlane} from './contact-shadows.js';

// The atlas contains the actual finished bodies, plates, wheels and coach
// destination display. Each vehicle has 24 azimuths and three elevations.
export function distantFleet(scene,atlas,capacity){
  atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=8;
  const tile=new T.PlaneGeometry(1,1),views=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4);
  views.setUsage(T.DynamicDrawUsage);tile.setAttribute('viewCell',views);
  const material=new T.MeshBasicMaterial({map:atlas,alphaTest:.29,alphaToCoverage:true,toneMapped:false});
  const rows=atlas.image.height/64;
  material.onBeforeCompile=s=>{
    s.vertexShader='attribute vec4 viewCell; varying vec4 fleetView;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n fleetView=viewCell;');
    s.fragmentShader='varying vec4 fleetView;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      vec2 grid=vec2(24.,${rows.toFixed(1)}),uv=clamp(vMapUv,vec2(.008),vec2(.992));
      float next=mod(fleetView.x+1.,24.);
      float top=grid.y-1.-fleetView.y,above=max(0.,top-1.);
      vec4 a=texture2D(map,(vec2(fleetView.x,top)+uv)/grid,-.50);
      vec4 b=texture2D(map,(vec2(next,top)+uv)/grid,-.50);
      a.rgb*=a.a;b.rgb*=b.a;
      vec4 sampleView=mix(a,b,fleetView.z);
      // The road-level chase camera normally sits below the lowest photographic
      // elevation. Avoid the elevated pair when it contributes no color.
      if(fleetView.w>.001){
        vec4 c=texture2D(map,(vec2(fleetView.x,above)+uv)/grid,-.50);
        vec4 d=texture2D(map,(vec2(next,above)+uv)/grid,-.50);
        c.rgb*=c.a;d.rgb*=d.a;
        sampleView=mix(sampleView,mix(c,d,fleetView.z),fleetView.w);
      }
      diffuseColor*=vec4(sampleView.rgb/max(sampleView.a,.001),sampleView.a);
    `);
  };
  const batch=new T.InstancedMesh(tile,material,capacity),shadow=new T.InstancedMesh(contactPlane,carShadow,capacity);
  for(const m of [batch,shadow]){m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.count=0;scene.add(m);}
  batch.name='Distant traffic fleet';shadow.name='Distant traffic contact shadows';shadow.renderOrder=-1;
  const dummy=new T.Object3D(),near=new WeakSet();let eye;
  return {
    begin(camera){eye=camera.position;batch.count=0;shadow.count=0;},
    detailed(car,distanceSq){
      // Retain the current detail level through a short transition band.
      const extend=car.line?43:12,threshold=(near.has(car)?114:105)+extend;
      if(distanceSq<threshold*threshold){near.add(car);return true;}
      near.delete(car);return false;
    },
    add(car,distanceSq){
      const bus=!!car.line,delivery=car.style===8,span=bus?13.64:delivery?7.24:5.92;
      const floor=groundHeight(car.x,car.z),center=bus?1.81:delivery?1.58:1.02;
      dummy.position.set(car.x,center+floor,car.z);
      const dx=eye.x-car.x,dz=eye.z-car.z;
      const az=(Math.atan2(dx,dz)+car.yaw)*24/(2*Math.PI),az0=Math.floor(az);
      const el=Math.atan2(eye.y-center-floor,Math.hypot(dx,dz))*180/Math.PI;
      const band=el<23?0:1,blend=band?T.MathUtils.clamp((el-23)/32,0,1):T.MathUtils.clamp((el-2)/21,0,1);
      views.setXYZW(batch.count,((az0%24)+24)%24,car.style*3+band,T.MathUtils.smoothstep(az-az0,.22,.78),blend);
      dummy.lookAt(eye);dummy.scale.set(span,span,1);dummy.updateMatrix();batch.setMatrixAt(batch.count++,dummy.matrix);
      if(distanceSq<230**2){
        dummy.position.y=floor+.013;dummy.rotation.set(0,-car.yaw,0);
        dummy.scale.set(bus?3.32:delivery?2.80:2.47,1,bus?12.55:delivery?6.33:car.style===1?4.37:5.31);
        dummy.updateMatrix();shadow.setMatrixAt(shadow.count++,dummy.matrix);
      }
    },
    end(){
      batch.visible=batch.count>0;shadow.visible=shadow.count>0;
      if(batch.count){batch.instanceMatrix.needsUpdate=true;views.needsUpdate=true;}
      if(shadow.count)shadow.instanceMatrix.needsUpdate=true;
    }
  };
}
