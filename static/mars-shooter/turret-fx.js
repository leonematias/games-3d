import {fireStream} from './fire-stream.js';
import * as THREE from 'three';

// Player-operated stations on the walls and on Roadhog share one burst profile.
export const heavyMG={
  damage:68,interval:1/18,belt:144,shake:.146,
  sound(sounds,muzzle){sounds.turretGun(1.06,Math.sign(muzzle.position.x)*.31*.46);}
};

// Camera-facing billows in world space keep their path when the turret turns.
export function turretEffects(scene,surface,gunLight=null){
  // The carrier already has a light in the Atlas scene and no flame stations.
  const jet=gunLight?null:fireStream(scene,true);
  const lamps=gunLight?[gunLight]:[new THREE.PointLight(0xffd08a,0,8),new THREE.PointLight(0xff7827,0,12)];
  if(!gunLight)scene.add(...lamps);
  const count=400,geometry=new THREE.InstancedBufferGeometry();
  geometry.copy(new THREE.PlaneGeometry(1,1));
  const positions=new Float32Array(count*3),params=new Float32Array(count*4);
  const centers=new THREE.InstancedBufferAttribute(positions,3),styles=new THREE.InstancedBufferAttribute(params,4);
  centers.setUsage(THREE.DynamicDrawUsage);styles.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('center',centers);geometry.setAttribute('style',styles);geometry.instanceCount=0;
  const fire=new THREE.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:`
    attribute vec3 center;attribute vec4 style;varying vec2 vUv;varying vec4 vStyle;
    void main(){vStyle=style;vUv=uv;vec4 mv=modelViewMatrix*vec4(center,1.);
      float a=style.z;mv.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy*style.x;
      gl_Position=projectionMatrix*mv;}`,fragmentShader:`
    varying vec2 vUv;varying vec4 vStyle;
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
    void main(){vec2 p=vUv*2.-1.;float t=vStyle.y;
      vec2 q=p*3.+vec2(vStyle.z,t*2.7);
      float n=.56*noise(q)+.29*noise(2.2*q)+.15*noise(4.7*q);
      float shape=1.-length(p)+.64*(n-.5);
      float alpha=smoothstep(.02,.53,shape)*(1.-smoothstep(.72,1.,t));
      float hot=clamp(shape*.74+n*.65-t*.8,0.,1.);
      vec3 color=mix(vec3(.36,.044,.008),vec3(1.,.32,.015),smoothstep(.04,.44,hot));
      color=mix(color,vec3(1.,.93,.57),smoothstep(.45,.87,hot));
      if(vStyle.w>2.5){float spokes=pow(abs(cos(atan(p.y,p.x)*5.)),5.);alpha=smoothstep(0.,.19,.21+.74*spokes-length(p))*(1.-t);color=mix(vec3(1.,.39,.05),vec3(1.,.99,.78),smoothstep(.04,.8,shape));}
      else if(vStyle.w>1.5){color=mix(vec3(.23,.19,.18),vec3(.49,.43,.39),n);alpha*=.27;}
      else if(vStyle.w>.5){color=mix(vec3(.28,.64,1.),vec3(1.,.98,.78),shape);alpha*=.88;}
      gl_FragColor=vec4(color,alpha);
      #include <colorspace_fragment>
    }`});
  const cloud=new THREE.Mesh(geometry,fire);cloud.frustumCulled=false;cloud.renderOrder=4;scene.add(cloud);
  const pool=Array.from({length:count},()=>({p:new THREE.Vector3(),v:new THREE.Vector3(),age:1,life:0}));
  let next=0;const axis=new THREE.Vector3(),right=new THREE.Vector3(),up=new THREE.Vector3();
  function puff(p,v,life,size,growth,kind){
    const b=pool[next++%count];b.p.copy(p);b.v.copy(v);Object.assign(b,{age:0,life,size,growth,kind,spin:Math.random()*6});
  }
  const lines=new THREE.InstancedMesh(new THREE.CylinderGeometry(.025,.045,1,5),new THREE.MeshBasicMaterial({color:0xffd583}),60);
  const brass=new THREE.InstancedMesh(new THREE.CylinderGeometry(.045,.045,.18,8),new THREE.MeshStandardMaterial({color:0xc3a35b,roughness:.34,metalness:.65}),80);
  scene.add(lines,brass);for(const m of [lines,brass]){m.count=0;m.frustumCulled=false;}
  const tracers=[],casings=[],pose=new THREE.Object3D(),yAxis=new THREE.Vector3(0,1,0);
  const settled=new THREE.InstancedMesh(brass.geometry,brass.material,140);
  const soot=new THREE.InstancedMesh(new THREE.CircleGeometry(1,13),new THREE.MeshBasicMaterial({color:0x362923,transparent:true,opacity:.48,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}),72);
  let spent=0,marks=0;
  for(const m of [settled,soot]){m.count=0;m.frustumCulled=false;scene.add(m);}
  function stamp(mesh,index){
    pose.updateMatrix();const capacity=mesh.instanceMatrix.count;
    mesh.setMatrixAt(index%capacity,pose.matrix);mesh.count=Math.min(capacity,index+1);mesh.instanceMatrix.needsUpdate=true;
  }
  function shot(s,end){
    if(!s.flame)s.muzzle.position.x=(s.muzzle.position.x>0?-1:1)*(s.spacing??.31);
    const start=s.muzzle.getWorldPosition(new THREE.Vector3());axis.copy(end).sub(start);const distance=axis.length();axis.normalize();
    const lamp=lamps[s.flame?1:0];lamp.position.copy(start).addScaledVector(axis,.45);lamp.intensity=s.flame?9:6;
    right.crossVectors(axis,yAxis).normalize();up.crossVectors(right,axis);
    if(s.flame){
      s.flameBursts=(s.flameBursts||0)+1;
      if(s.flameBursts%3===1){
        for(let j=1;j<=4;j++){
          pose.position.lerpVectors(start,end,j/4);
          const floor=surface(pose.position.x,pose.position.z);
          if(Math.abs(pose.position.y-floor)>2.4)continue;
          pose.position.y=floor+.09;pose.rotation.set(-Math.PI/2,0,Math.atan2(axis.x,axis.z));
          pose.scale.set(.44+j*.13,.82+j*.21,1);stamp(soot,marks++);
        }
      }
      s.flowLength=distance;s.flowTime=.215;
      jet.emit(start,axis,distance,.016);
    }else{
      puff(start,axis.clone().multiplyScalar(.45),.085,1.14,.2,3);
      tracers.push({p:start.clone(),dir:axis.clone(),distance,at:0});
      const velocity=right.clone().multiplyScalar(2.3).addScaledVector(yAxis,2);
      casings.push({p:s.pivot.getWorldPosition(new THREE.Vector3()).addScaledVector(right,.62),v:velocity,t:0});
      for(let j=0;j<6;j++)puff(start.clone().addScaledVector(axis,j*.16),axis.clone().multiplyScalar(2),.07,.2+Math.sin(j*.63)*.58,.15,1);
      puff(start,axis.clone().multiplyScalar(1.2),.56,.24,.8,2);
    }
  }
  function nozzle(s,dt){
    if(!s.flame||!(s.flowTime>0))return;
    s.flowTime-=dt;
    const start=s.muzzle.getWorldPosition(new THREE.Vector3());
    axis.set(0,0,-1).applyQuaternion(s.pivot.quaternion);
    jet.emit(start,axis,s.flowLength,dt);
    lamps[1].position.copy(start).addScaledVector(axis,2);
    lamps[1].intensity=37+8*Math.sin(s.flowTime*64);
  }
  function update(dt){
    lamps[0].intensity*=Math.exp(-dt*27);if(jet)lamps[1].intensity*=Math.exp(-dt*7);
    let n=0;
    for(const b of pool){if(b.age>=b.life)continue;b.age+=dt;const t=b.age/b.life;if(t>=1)continue;
      b.p.addScaledVector(b.v,dt);b.v.y+=(b.kind===2?2.4:1.8)*dt;b.p.toArray(positions,n*3);
      params.set([b.size+b.growth*t,t,b.spin+t*.8,b.kind],n*4);n++;
    }
    geometry.instanceCount=n;centers.needsUpdate=true;styles.needsUpdate=true;
    let i=0;
    for(let k=tracers.length-1;k>=0;k--){
      const tr=tracers[k];tr.at+=dt*125;if(tr.at>tr.distance+5){tracers.splice(k,1);continue;}
      const tip=Math.min(tr.at,tr.distance),tail=Math.max(0,tr.at-5);
      pose.position.copy(tr.p).addScaledVector(tr.dir,(tip+tail)/2);pose.quaternion.setFromUnitVectors(yAxis,tr.dir);pose.scale.set(1,Math.max(.03,tip-tail),1);pose.updateMatrix();lines.setMatrixAt(i++,pose.matrix);
    }
    lines.count=i;lines.instanceMatrix.needsUpdate=true;i=0;
    for(let k=casings.length-1;k>=0;k--){const c=casings[k];c.t+=dt;if(c.p.y<=surface(c.p.x,c.p.z)+.09||c.t>2){
        pose.position.copy(c.p);pose.position.y=surface(c.p.x,c.p.z)+.09;pose.rotation.set(1.48,0,c.t*9+spent);pose.scale.setScalar(1);stamp(settled,spent++);
        casings.splice(k,1);continue;
      }
      c.v.y-=9.8*dt;c.p.addScaledVector(c.v,dt);pose.position.copy(c.p);pose.rotation.set(c.t*15,1,c.t*9);pose.scale.setScalar(1);pose.updateMatrix();brass.setMatrixAt(i++,pose.matrix);
    }
    brass.count=i;brass.instanceMatrix.needsUpdate=true;
  }
  function reset(){
    for(const b of pool)b.age=b.life;
    for(const light of lamps)light.intensity=0;
    tracers.length=casings.length=spent=marks=next=0;
    geometry.instanceCount=lines.count=brass.count=settled.count=soot.count=0;
    jet?.clear();
  }
  return {shot,nozzle,update,finish:jet?.update,clear:jet?.clear,reset};
}
