import * as T from 'three';
import {DOWNTOWN_Z,EDGE,ROAD} from './streets.js';

export function streetSun(scene){
  const sun=new T.DirectionalLight(0xffe0b5,2.15);
  const offset=new T.Vector3(-47,48,37),direction=offset.clone().normalize();
  // Same axes as the shadow camera's lookAt, fixed to the world for the whole shift.
  const right=new T.Vector3().crossVectors(sun.up,direction).normalize();
  const up=new T.Vector3().crossVectors(direction,right);
  const shadow=sun.shadow,cam=shadow.camera,harborFar=235,harborBias=-.00028;
  sun.castShadow=true;
  shadow.mapSize.set(2048,2048);
  Object.assign(cam,{left:-54,right:54,top:54,bottom:-54,near:1,far:harborFar});
  shadow.bias=harborBias;
  shadow.normalBias=.035;
  scene.add(sun,sun.target);

  const southLanding=-EDGE-ROAD,northLanding=DOWNTOWN_Z+EDGE+ROAD;
  return (x,z,y=0)=>{
    const crossing=T.MathUtils.smoothstep(-z,-southLanding,-northLanding);
    // Another 256 m along the ray puts even the low corner of the near plane
    // above the landmark's crown. Slide the far plane equally to keep the
    // street-side limit, and preserve the original depth bias in metres.
    const lift=256*crossing;
    if(cam.far!==harborFar+lift){
      cam.far=harborFar+lift;
      shadow.bias=harborBias*(harborFar-cam.near)/(cam.far-cam.near);
      cam.updateProjectionMatrix();
    }
    const target=sun.target.position.set(x,y,z);
    if(crossing>0){
      const texel=(cam.right-cam.left)/shadow.mapSize.x;
      const u=target.dot(right),v=target.dot(up);
      target.addScaledVector(right,(Math.round(u/texel)*texel-u)*crossing);
      target.addScaledVector(up,(Math.round(v/texel)*texel-v)*crossing);
    }
    sun.position.copy(target).add(offset).addScaledVector(direction,lift);
  };
}
