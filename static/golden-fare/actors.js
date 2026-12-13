import {hillPose,project,roadHeight,inHeights,rampSlope} from './heights-road.js';
import {dressPippa} from './pippa-outfit.js';
import {chooseWalk} from './find-pippa.js';
import {storyVehicles} from './story-view.js';
import {cabSpecs} from './cab-specs.js';
import * as T from 'three';
import {prepareResident} from './resident-batches.js';
import {seatAnchor,cabinPeople,wheelPose} from './cabin-people.js';
import {wardrobe,seatModels,passengerCast} from './cab-occupants.js';
import {parcelLX,marinaSport} from './touring-taxis.js';
import {meridianRS} from './meridian-rs.js';
import {explodeCab} from './cab-wreck.js';
import {hyperTaxi} from './hyper-taxis.js';
import {sportsTaxi} from './veloce.js';
import {cabDoors} from './cab-doors.js';
import {streetLods,middleTraffic,residentLods} from './street-lods.js';
import {distantFleet} from './distant-fleet.js';
import {streetLightProbes} from './street-probes.js';
import {cabBodywork} from './cab-bodywork.js';
import {panelWear} from './panel-wear.js';
import {transitStops,stopQueues} from './transit-stops.js';
import {transitFleet} from './transit.js';
import {makeReceiverShadows} from './receiver-shadows.js';
import {makeTirePads} from './road-pads.js';
import {fitSidewalkRoute,indexSidewalkRoutes} from './sidewalk-routes.js';
import {busStops} from './bus-service.js';
import {crossingSites} from './crossings.js';
import {groundHeight,wheelSupport,tireProfile} from './curb-support.js';
import {GLTFLoader} from '../castle-siege/vendor/GLTFLoader.js';
import {clone as cloneRig} from '../castle-siege/vendor/SkeletonUtils.js';
import {finishTaxi,fleetModel,wheelFace,patrolEquipment} from './fleet-finish.js';
import {fitCabTrim} from './cab-trim.js';
import {canvasTexture} from './city.js';
import {axleFootprint,carShadow,contactPlane,supportShadow} from './contact-shadows.js';
import {BLOCK,coordinates,nearest,ROAD,roadZ,DOWNTOWN_Z} from './streets.js';

const loader=new GLTFLoader(),dir='/games-3d/static/golden-fare/assets/';
let residents;
function loadResidents(){
  return residents??=Promise.all(['sarah','coach-bea','mechanic-jo'].map(n=>loader.loadAsync('/games-3d/character/api/characters/'+n+'/glb').then(prepareResident)));
}
export async function makeVehicles(scene,renderer,traffic){
  const [cabAsset,suv,van,hatch,sedan,coach,shelter,courier,probes,outerFleet,lods]=await Promise.all([
    ...['cab','suv','van','hatch','sedan','citybus','bus-shelter','panel-van'].map(n=>loader.loadAsync(dir+n+'.glb')),streetLightProbes(renderer,dir),
    new T.TextureLoader().loadAsync(dir+'fleet-distance.webp'),streetLods()
  ]);
  scene.environment=probes.harbor;
  const root=new T.Group(),body=cabAsset.scene;root.add(body);scene.add(root);
  const wheels=[],brakes=[];
  body.traverse(o=>{
    if(!o.isMesh)return;
    o.castShadow=true;
    const m=o.material;
    if(o.name==='Paint'){
      m.color.set('#ffa60c');m.metalness=.3;m.roughness=.26;m.envMapIntensity=1.2;
    }else if(o.name==='Glass'){
      m.color.set('#435965');m.metalness=.62;m.roughness=.105;m.envMapIntensity=1.35;
    }else if(o.name==='Chrome'){m.metalness=.82;m.roughness=.22;}
    else if(o.name==='Tail'){m.emissive.set('#a6190a');brakes.push(m);}
    if(o.name.startsWith('Wheel'))wheels.push(o);
  });
  // Pitch and roll belong to the sprung body. Keep the axle pivots at tire height.
  for(const wheel of wheels){root.attach(wheel);wheel.rotation.order='YXZ';}
  const centerStop=fitCabTrim(body,brakes);
  const {rider,setHired}=finishTaxi(body);let lastRider=-2;
  for(const wheel of wheels){
    wheel.geometry.computeBoundingBox();const b=wheel.geometry.boundingBox;
    const face=wheelFace((b.max.y-b.min.y)*.31,8);face.position.x=wheel.position.x>0?b.max.x+.002:b.min.x-.002;
    if(wheel.position.x<0)face.rotation.y=Math.PI;wheel.add(face);
  }
  const cabPaint=body.getObjectByName('Paint').material;
  const displaySedan=root.clone(true);
  const showroomPaint=cabPaint.clone();showroomPaint.color.set(cabSpecs('sedan').paint);
  displaySedan.getObjectByName('Paint').material=showroomPaint;
  let lastSpec;
  const rigs=await loadResidents(),seated=seatModels(rigs),occupants=cabinPeople(rigs);
  const playerDriver=occupants.drivers[1].clone();
  const drawStoryCar=storyVehicles(scene,displaySedan,sedan.scene,seated,occupants.drivers);
  for(const model of seated){model.position.set(.375,.715,.53);model.visible=false;rider.add(model);}
  const guests=seated.map(model=>{
    const guest=model.clone();guest.visible=false;rider.add(guest);return guest;
  });
  const palette=['#b55f47','#e0d7bc','#60827b','#333e49','#82423b','#466d8d','#bdafa0','#e6e0cc'];
  const sources=[suv,hatch,van,suv,van,sedan,suv,courier];
  const variants=palette.map((color,i)=>fleetModel(scene,sources[i].scene,color,traffic.length,['suv','hatch','van','suv','van','sedan','suv','courier'][i],['LBN 904','QYF 682','RKT 257','FJP 518','ULS 843','CDW 375','MSP 694','RFR 620'][i],i===7?occupants.operator:occupants.drivers[[0,1,0,2,1,2,1][i]]));
  const patrols=traffic.filter(car=>car.police);
  const markings=patrolEquipment(scene,sedan.scene,patrols);
  const patrolSlot=variants.length;
  variants.push(fleetModel(scene,sedan.scene,'#1e2a32',Math.max(1,patrols.length),'sedan','SP POLICE',occupants.drivers[2]));
  const middle=middleTraffic(scene,lods,traffic.length,palette);
  const far=distantFleet(scene,outerFleet,traffic.length);
  const doors=cabDoors(body);
  const transit=transitFleet(scene,coach.scene,traffic.filter(c=>c.line),occupants);
  const wear=panelWear(body.getObjectByName('Paint').material,variants,traffic.length,transit.paints);
  const customCabs={parcel:parcelLX(cabPaint),marina:marinaSport(cabPaint),meridian:meridianRS(cabPaint),ion:hyperTaxi('ion',cabPaint),vxr:hyperTaxi('vxr',cabPaint),gt:sportsTaxi(cabPaint)};
  const upgrades=Object.values(customCabs);
  for(const car of upgrades){
    car.root.visible=false;root.add(car.root);
    if(car.setHired)car.doors=cabDoors(car.body);
  }
  const bodies={sedan:body};
  for(const [id,model] of Object.entries(customCabs))bodies[id]=model.body;
  const bodywork=cabBodywork(scene,bodies);
  const exterior=new Set();
  root.traverse(o=>{
    if(!o.isMesh)return;
    for(const m of [].concat(o.material)){
      if(m.isMeshStandardMaterial||m.isMeshLambertMaterial)o.receiveShadow=true;
      if(m.isMeshStandardMaterial)exterior.add(m);
    }
  });
  for(const variant of variants)for(const part of [variant.shell,variant.glass,variant.wheels])exterior.add(part.material);
  coach.scene.traverse(o=>{if(o.isMesh)for(const m of [].concat(o.material))if(m.isMeshStandardMaterial)exterior.add(m);});
  const paintMaterials=new Set([body.getObjectByName('Paint').material,...variants.map(v=>v.shell.material)]);
  for(const m of transit.paints.values())exterior.add(m);
  for(const m of exterior)probes.apply(m,paintMaterials.has(m));
  const localWheel=new T.Object3D(),wheelWorld=new T.Matrix4(),axleFrame=new T.Matrix4();
  const dummy=new T.Object3D();
  const footprints=variants.map(v=>axleFootprint(v.axles));
  const cabAxles=wheels.map(w=>w.position.clone());
  for(const car of upgrades){
    car.axleSlots=car.wheels.map(w=>wheels.findIndex(s=>Math.sign(s.position.x)===Math.sign(w.position.x)&&Math.sign(s.position.z)===Math.sign(w.position.z)));
    if(car.doors){
      car.axles=cabAxles.slice();
      car.wheels.forEach((w,i)=>{car.axles[car.axleSlots[i]]=w.position.clone();});
      car.footprint=axleFootprint(car.axles);
      car.profiles=Array(4).fill(tireProfile(car.wheels[0].getObjectByName('Tread').geometry));
    }
  }
  const skidAxles=cabAxles.map(p=>p.clone());
  const cabFootprint=axleFootprint(cabAxles);
  const ground={wheels:new Float32Array(4),contacts:new Float64Array(8),surface:new Float32Array(4),height:0,pitch:0,roll:0,range:0};
  const shadows=new T.InstancedMesh(contactPlane,carShadow,traffic.length+1);
  shadows.instanceMatrix.setUsage(T.DynamicDrawUsage);
  shadows.frustumCulled=false;shadows.renderOrder=-1;scene.add(shadows);
  const shadowWorld=new T.Matrix4();
  const tirePads=makeTirePads(scene,traffic.length+1);
  const underbody=makeReceiverShadows(scene);
  const cabProfiles=wheels.map(w=>tireProfile(w.geometry));
  const trafficProfiles=variants.map(v=>{
    const r=tireProfile(v.wheels.geometry),l={radius:r.radius,rows:r.rows.map(([x,h])=>[-x,h])};
    return v.axles.map(p=>p.x<0?l:r);
  });
  let shadowCount=0;
  function vehicleShade(frame,footprint,yaw){
    if(ground.height<.001 && ground.range<.002){
      shadows.setMatrixAt(shadowCount++,shadowWorld.multiplyMatrices(frame,footprint));return;
    }
    underbody.add(frame,footprint,yaw);
    if(ground.range<.014)return;
    for(let i=0;i<4;i++)tirePads.add(ground.contacts[2*i],ground.contacts[2*i+1],yaw);
  }
  const trafficFrustum=new T.Frustum(),viewProjection=new T.Matrix4(),carBounds=new T.Sphere(new T.Vector3(),8);
  const warmTransit=camera=>Promise.all([transit.previewModel,shelter.scene].filter(Boolean).map(model=>renderer.compileAsync(model,camera,scene)));
  let updateStops,destroyed=null;
  function wreckCar(car,storySkill){
    if(car.line)return null; // Buses have a separate passenger and door simulation.
    const slot=car.style===8?7:car.style;
    const source=storySkill==='tail'?displaySedan:car.police?sedan.scene:sources[slot].scene;
    const color=storySkill==='tail'?'#2987aa':storySkill?'#9c496c':car.police?'#1e2a32':palette[slot];
    // Traffic shares instanced meshes. Scatter a temporary copy of only the
    // struck model, and omit that instance from every level of detail.
    const copy=source.clone();
    copy.visible=true;copy.position.set(car.x,groundHeight(car.x,car.z),car.z);
    copy.rotation.set(car.pitch||0,-car.yaw,car.roll||0,'YXZ');
    const burst=explodeCab(scene,copy,color);
    destroyed=car;
    return {center:copy.position,step:burst.step,dispose(){burst.dispose();destroyed=null;}};
  }
  return {jobFleet:{sedan,hatch,coach,courier,driver:occupants.drivers[1]},root,wear,bodywork,wreckCar,displaySedan,drawStoryCar,cabAxles,skidAxles,warmTransit,transitRiders:seated,installStops(solids){updateStops=transitStops(scene,shelter.scene,seated,solids,traffic.filter(a=>a.line));},
    update(c,dt,input,camera,riderIndex=-1,service=0,goal=null,time=0,party=null,boarding=riderIndex<0,eye=c){
    const spec=cabSpecs(c.model??c.sport);
    const custom=customCabs[spec.id];
    playerDriver.visible=!!seatAnchor[spec.id]&&!eye.sightseeing&&!c.unoccupied;
    if(lastSpec!==spec){
      (custom?.body??body).add(playerDriver);
      if(seatAnchor[spec.id])playerDriver.position.set(...(custom?seatAnchor[spec.id]:seatAnchor.cab));
      cabPaint.color.set(spec.paint);(custom?.doors?custom.body:body).add(rider);
      for(const car of upgrades)car.root.visible=car===custom;
      for(const [i,p] of cabAxles.entries())skidAxles[i].copy(p);
      custom?.wheels.forEach((w,i)=>skidAxles[custom.axleSlots[i]].copy(w.position));
      body.visible=!custom;lastSpec=spec;
    }
    updateStops?.(c,time);
    const doorSide=(custom?.doors??doors).update(c,service,goal,dt,!boarding);
    if(riderIndex>=0)rider.position.x=doorSide<0?-.746:0;
    probes.update(c.z);wear.cab(c,bodywork.saved());
    if(riderIndex!==lastRider){
      lastRider=riderIndex;rider.visible=riderIndex>=0;setHired(rider.visible);for(const car of upgrades)car.setHired?.(rider.visible);
      for(const [i,model] of seated.entries())model.visible=rider.visible&&i===passengerCast[riderIndex];
    }
    if(party?.length){
      rider.position.x=0;
      seated.forEach(m=>m.visible=false);
      party.forEach((hotel,seat)=>{
        const guest=guests[passengerCast[hotel]];guest.visible=true;
        guest.position.set(seat===1?-.37:.375,.715,seat===2?-.42:.53);
      });
    }else for(const guest of guests)guest.visible=false;
    viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    trafficFrustum.setFromProjectionMatrix(viewProjection);
    wheelSupport(c.x,c.z,c.yaw,custom?.axles??cabAxles,ground,custom?.profiles??cabProfiles,c.steer);
    const grade=hillPose(c);
    let pitch=grade.pitch;
    if(c.flight){
      const nose=Math.atan2(c.upSpeed,Math.max(10,Math.hypot(c.vx,c.vz)));
      pitch+=(nose-pitch)*Math.min(1,c.lift/.6);
    }else if(c.lift)pitch=Math.atan(Math.tan(pitch)+rampSlope(c.yaw));
    root.position.set(c.x,(c.flight?c.y:grade.y)+(c.lift||0),c.z);
    root.rotation.set(pitch,-c.yaw,grade.roll,'YXZ');
    if(inHeights(c.x,c.z)&&!c.lift){
      // Suspension travel at each contact compensates for road twist and
      // different wheelbases. Transform the tread point through the tilted chassis.
      root.updateMatrix();const m=root.matrix.elements;
      for(const [i,axle] of skidAxles.entries()){
        const x=c.x+m[0]*axle.x+m[8]*axle.z,z=c.z+m[2]*axle.x+m[10]*axle.z;
        const plane=grade.y+m[1]*axle.x+m[9]*axle.z;
        ground.wheels[i]=(roadHeight(x,z,c.y)-plane)*m[5];
      }
    }
    body.position.y=ground.height;body.rotation.z=c.roll+ground.roll;body.rotation.x=c.pitch+ground.pitch;
    for(let k=0;k<wheels.length;k++){
      const w=wheels[k];w.visible=!custom;w.position.y=cabAxles[k].y+ground.wheels[k];w.rotation.x-=c.speed*dt/.32;
      if(w.position.z<0)w.rotation.y=-c.steer;
    }
    if(custom){
      custom.body.position.y=body.position.y;custom.body.rotation.copy(body.rotation);
      custom.tail.emissiveIntensity=input.brake||input.hand?3:.65;
      custom.wheels.forEach((wheel,i)=>{
        const k=custom.axleSlots[i];wheel.position.y=(custom.radius??.33)+ground.wheels[k];
        if(custom.axles){
          wheel.rotation.x-=c.speed*dt/custom.radius;wheel.rotation.y=wheel.position.z<0?-c.steer:0;
        }else wheel.rotation.copy(wheels[k].rotation);
      });
    }
    bodywork.update(c,spec.id,time);
    dummy.position.set(c.x,ground.height+grade.y,c.z);dummy.rotation.set(ground.pitch+grade.pitch,-c.yaw,ground.roll+grade.roll,'YXZ');dummy.updateMatrix();
    shadowCount=0;tirePads.begin();underbody.begin();if(root.visible)vehicleShade(dummy.matrix,custom?.footprint??cabFootprint,c.yaw);
    const braking=input.brake||input.hand;
    centerStop.color.setHex(braking?0xf11a18:0x671318);
    for(const m of brakes)m.emissiveIntensity=braking?2.65:.075;
    const count=variants.map(()=>0),occupied=variants.map(()=>0);
    transit.begin();middle.begin();far.begin(camera);markings.begin();
    for(const a of traffic){
      if(c.racing||c.footJob||(c.guest&&a.police)||a===destroyed)continue;
      const dx=a.x-eye.x,dz=a.z-eye.z,range=dx*dx+dz*dz;
      if(range>430**2)continue;
      // Retain a generous shadow margin beyond the view, while keeping unseen
      // vehicles in the full simulation for the next turn of the camera.
      carBounds.center.set(a.x,1,a.z);if(!trafficFrustum.intersectsSphere(carBounds))continue;
      if(!a.police&&!far.detailed(a,range)){far.add(a,range);continue;}
      if(a.line){wear.bus(a);transit.draw(a,ground,vehicleShade,time);continue;}
      dummy.position.set(a.x,.004,a.z);dummy.rotation.set(0,-a.yaw,0);dummy.updateMatrix();
      axleFrame.copy(dummy.matrix);
      const slot=a.police?patrolSlot:a.style===8?7:a.style,v=variants[slot];
      wheelSupport(a.x,a.z,a.yaw,v.axles,ground,trafficProfiles[slot],a.wheelSteer||0);
      dummy.position.y+=ground.height;dummy.rotation.set(ground.pitch,-a.yaw,ground.roll,'YXZ');dummy.updateMatrix();
      vehicleShade(dummy.matrix,footprints[slot],a.yaw);
      dummy.rotation.set((a.pitch||0)+ground.pitch,-a.yaw,(a.roll||0)+ground.roll,'YXZ');dummy.updateMatrix();
      if(!a.police&&!middle.detailed(a,(a.x-camera.position.x)**2+(a.z-camera.position.z)**2)){
        middle.draw(a,dummy.matrix);continue;
      }
      const index=count[slot]++;
      if(a.police)markings.draw(a,dummy.matrix,time);
      wear.fleet(a,index,slot);v.shell.setMatrixAt(index,dummy.matrix);v.glass.setMatrixAt(index,dummy.matrix);v.plates.setMatrixAt(index,dummy.matrix);
      if(!a.parked)v.person.setMatrixAt(occupied[slot]++,dummy.matrix);
      v.shell.geometry.attributes.stopLamp.setX(index,a.braking?1:0);
      for(let k=0;k<v.axles.length;k++){
        const pivot=v.axles[k];localWheel.position.copy(pivot);localWheel.position.y+=ground.wheels[k];
        localWheel.rotation.set(-(a.travel||0)/pivot.y,pivot.x<0?Math.PI:0,0,'YXZ');
        if(pivot.x<0)localWheel.rotation.x*=-1;
        if(pivot.z<0)localWheel.rotation.y-=a.wheelSteer||0;
        localWheel.updateMatrix();wheelWorld.multiplyMatrices(axleFrame,localWheel.matrix);
        v.wheels.setMatrixAt(4*index+k,wheelWorld);
      }
    }
    middle.end();far.end();wear.finish();tirePads.end();underbody.end();
    shadows.count=shadowCount;shadows.instanceMatrix.needsUpdate=true;
    variants.forEach((v,i)=>{
      for(const m of [v.shell,v.glass,v.plates,v.wheels]){
        m.count=count[i]*(m===v.wheels?4:1);m.visible=m.count>0;
        if(m.visible)m.instanceMatrix.needsUpdate=true;
      }
      v.person.count=occupied[i];v.person.visible=occupied[i]>0;
      if(v.person.visible)v.person.instanceMatrix.needsUpdate=true;
      if(v.shell.visible)v.shell.geometry.attributes.stopLamp.needsUpdate=true;
    });
  }};
}

// Contacts read the pivot's local position. Only a visible rig needs its
// bone matrices propagated for skinning and shadows on this frame.
class ResidentPivot extends T.Group {
  updateMatrixWorld(force){
    if(this.visible)super.updateMatrixWorld(force);
  }
}

// Project the cab number in the hoodie's bind pose so it bends with the
// cloth. The driver's wardrobe material is private to this rig.
function driverUniform(hoodie){
  const patch=canvasTexture(256,256,c=>{
    c.textAlign='center';c.fillStyle='#ffc555';c.font='bold 54px Arial';
    c.fillText('TAXI',128,63);
    c.fillStyle='#fff2ce';c.font='bold 126px Arial';c.fillText('018',128,172);
    c.fillStyle='#ffc555';
    for(let i=0;i<12;i++)c.fillRect(32+i*16,193+(i%2)*16,16,16);
  });
  hoodie.material.color.set('#317875');
  hoodie.material.onBeforeCompile=shader=>{
    shader.uniforms.driverPatch={value:patch};
    shader.vertexShader='varying vec3 uniformPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n uniformPos=position;');
    shader.fragmentShader='varying vec3 uniformPos; uniform sampler2D driverPatch;\n'+
      shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
        vec2 patchUV=vec2(-uniformPos.x,uniformPos.y-1.16)/.25+.5;
        vec4 badge=texture2D(driverPatch,patchUV);
        if(uniformPos.z<0.)diffuseColor.rgb=mix(diffuseColor.rgb,badge.rgb,badge.a);`);
  };
}

export async function makePeople(scene,walkerSlots=56){
  const [rigs,lods]=await Promise.all([loadResidents(),streetLods()]);
  const makeOutfit=residentLods(lods);
  function person(i,clip,streetActor=false){
    const src=rigs[i%rigs.length],model=cloneRig(src.scene),pivot=new ResidentPivot();pivot.add(model);
    // These rigs animate in metres. Their unposed skin bounds omit the
    // skeleton's standing height; deriving scale from them enlarges walkers.
    model.position.y=.016;
    let outsole;
    const palettes=[];
    model.traverse(o=>{
      if(!o.isMesh)return;
      if(/^(toolbox|wrench|clipboard)/.test(o.name)){o.visible=false;return;}
      if(o.isSkinnedMesh){
        const slot=o.userData.posePalette;
        o.skeleton=palettes[slot]??=o.skeleton;
        if(o.name.endsWith('_sole'))outsole=o;
      }
      o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;
      const tint=wardrobe(o,i);
      if(tint){o.material=o.material.clone();o.material.color.set(tint);}
    });
    const mix=new T.AnimationMixer(model),action=mix.clipAction(src.animations.find(a=>a.name===clip));action.play();action.time=i*.17;
    // Locate the heel and ball at the bottom of this shoe in the rig's bind pose.
    // Storing them in bone space lets the shadow follow heel strike and toe-off.
    outsole.geometry.computeBoundingBox();
    const {min,max}=outsole.geometry.boundingBox,{bones,boneInverses}=outsole.skeleton;
    function pad(side,joint,z){
      const bone=model.getObjectByName('mixamorig'+side+joint);
      const inverse=boneInverses[bones.indexOf(bone)];
      const local=new T.Vector3().setFromMatrixPosition(inverse.clone().invert());
      local.y=min.y;
      local.z=z;
      return {bone,local:local.applyMatrix4(inverse)};
    }
    const feet=['Left','Right'].map(side=>({
      heel:pad(side,'Foot',T.MathUtils.lerp(min.z,max.z,.2)),
      ball:pad(side,'ToeBase',T.MathUtils.lerp(min.z,max.z,.8))
    }));
    const hips=model.getObjectByName('mixamorigHips');
    const outfit=streetActor?makeOutfit(model,i):null;
    let pendingPose=0,poseClock=0,posed=false;
    const actor={pivot,mix,action,clips:src.animations,feet,hips,middle:false,
      animate(animationDelta,distanceSq,dt){
        const previous=actor.middle;
        actor.middle=outfit?.(distanceSq)??false;
        pendingPose+=animationDelta;poseClock+=dt;
        if(!posed||previous!==actor.middle||!actor.middle||poseClock>=1/18){
          mix.update(pendingPose);pendingPose=0;
          poseClock=posed?poseClock%(1/18):(i%6)/108;posed=true;
        }
      }};
    scene.add(pivot);return actor;
  }
  const tech=person(2,'interact'),techWalk=tech.mix.clipAction(tech.clips.find(c=>c.name==='walk'));
  tech.pivot.traverse(o=>{if(o.name.startsWith('wrench'))o.visible=true;});
  techWalk.play().setEffectiveWeight(0);tech.pivot.visible=false;tech.pivot.name='Fleet mechanic';
  function repairCrew(cab,t){
    tech.pivot.visible=t!==null;if(t===null)return;
    const moving=t<1.2||t>4.6,approach=Math.min(1,t/1.2,(6-t)/1.4);
    const co=Math.cos(cab.yaw),si=Math.sin(cab.yaw),side=Math.sign(-cab.x*co)||1;
    const forward=.68-(1-approach)*2.2,dx=side*1.36*co,dz=side*1.36*si;
    tech.pivot.position.set(cab.x+dx+si*forward,.04,cab.z+dz-co*forward);
    tech.pivot.rotation.y=moving?Math.atan2(si,-co)+(t>4.6?Math.PI:0):Math.atan2(-dx,-dz);
    techWalk.setEffectiveWeight(moving?1:0);techWalk.time=t%techWalk.getClip().duration;
    tech.action.setEffectiveWeight(moving?0:1);tech.action.time=(t*1.3)%tech.action.getClip().duration;tech.mix.update(0);
  }
  const walkers=[];
  // The clip's planted foot travels back about 1.6 m per second of animation.
  const walkClipSpeed=1.6;
  for(let i=0;i<walkerSlots;i++)walkers.push(person(i,'walk',true));
  function withGaits(actor){
    actor.pivot.visible=false;
    const gait=name=>{
      const a=actor.mix.clipAction(T.AnimationClip.findByName(actor.clips,name));a.play().setEffectiveWeight(0);a.paused=true;return a;
    };
    actor.walk=gait('walk');actor.run=gait('run');return actor;
  }
  // Both clips lead with the same leg. Sample the same fraction of each
  // cycle so changing gait mid-step doesn't swap the planted foot.
  function poseStride({action,walk,run,mix},moving,running,phase,dt){
    action.setEffectiveWeight(1-moving);
    walk.setEffectiveWeight(moving*(1-running));
    run.setEffectiveWeight(moving*running);
    walk.enabled=walk.weight>0;
    run.enabled=run.weight>0;
    walk.time=phase*walk.getClip().duration;
    run.time=phase*run.getClip().duration;
    mix.update(dt);
  }
  const paths=[],riders=rigs.map((_,i)=>withGaits(person(i,'wave')));
  let passenger=riders[passengerCast[0]];
  const target=new T.Vector3(),bend=new T.Vector3();
  const doorClearance=1.2,rearSeatZ=.57;
  let doorSide=1,lastService=0,gaitWeight=0,stridePhase=0,runBlend=0,stopX,stopZ;
  // Use the same resident and teal outfit as the cab's seated driver.
  const driver=withGaits(person(1,'idle'));
  driver.pivot.name='Driver on foot';
  driver.pivot.traverse(o=>{
    if(o.name==='bandana')o.visible=false;
    if(o.name==='hoodie')driverUniform(o);
    if(o.name==='hair_long_wavy')o.material.color.set('#733c2a');
  });
  function drawDriver(p,dt){
    driver.pivot.visible=!!p.sightseeing;
    if(!driver.pivot.visible)return;
    driver.pivot.position.set(p.x,p.y,p.z);
    driver.pivot.rotation.y=Math.PI-p.yaw-p.facing;
    poseStride(driver,p.gait,p.runBlend,p.stride,dt);
  }
  const actors=[...walkers,passenger,driver],crossers=[];
  function installCrossings(sites){
    for(const site of sites)for(const walker of site.walkers){
      const actor=person(1+crossers.length,'idle',true);
      actor.walk=actor.mix.clipAction(T.AnimationClip.findByName(actor.clips,'walk'));
      actor.walk.play().setEffectiveWeight(0);
      actor.pivot.visible=false;actor.walker=walker;
      actor.pivot.name='Pedestrian crossing '+site.x+','+site.z+' '+walker.dir;
      crossers.push(actor);actors.push(actor);
    }
  }
  const capacity=(actors.length+1+busStops.length+crossingSites.length*2+4)*5,geometry=contactPlane.clone(),material=supportShadow.clone();
  material.vertexColors=true;
  const tint=new T.InstancedBufferAttribute(new Float32Array(capacity*4).fill(1),4);
  tint.setUsage(T.DynamicDrawUsage);geometry.setAttribute('color',tint);
  const soles=new T.InstancedMesh(geometry,material,capacity);
  soles.instanceMatrix.setUsage(T.DynamicDrawUsage);
  soles.frustumCulled=false;soles.renderOrder=-1;scene.add(soles);
  const heel=new T.Vector3(),ball=new T.Vector3(),hipsCenter=new T.Vector3(),sole=new T.Object3D();
  const curbDistance=(x,z)=>Math.min(Math.abs(x-nearest(x)),Math.abs(z-roadZ(z)))-ROAD;
  const passengerFoot=new T.Vector3();
  let lastPassengerTime=-1,lastPickup;
  function updatePassenger(c,time,dt,goal,pickup,service,cast){
    const current=riders[passengerCast[cast]];
    if(passenger!==current){
      passenger.pivot.visible=false;passenger=current;actors[walkers.length]=current;stopX=undefined;
    }
    const shown=pickup&&Math.hypot(goal.x-c.x,goal.z-c.z)<75;
    if(lastPassengerTime===time&&lastPickup===pickup&&stopX===goal.x&&stopZ===goal.z&&
       lastService===service&&shown===passenger.pivot.visible)return;
    lastPassengerTime=time;lastPickup=pickup;
    const {pivot,walk,run}=passenger;
    const walkLength=walkClipSpeed*walk.getClip().duration,runLength=4.7*run.getClip().duration;
    pivot.visible=shown;
    if(!pickup){stopX=undefined;return;}

    const vertical=Math.abs(goal.x-nearest(goal.x))<Math.abs(goal.z-roadZ(goal.z));
    const side=Math.sign(vertical?goal.x-nearest(goal.x):goal.z-roadZ(goal.z));
    const waitX=goal.x+(vertical?3.75*side:0),waitZ=goal.z+(vertical?0:3.75*side);
    const p=passengerFoot;
    if(stopX!==goal.x||stopZ!==goal.z){
      stopX=goal.x;stopZ=goal.z;p.set(waitX,0,waitZ);
      lastService=0;gaitWeight=0;stridePhase=0;runBlend=0;
      pivot.rotation.y=Math.atan2(goal.x-waitX,goal.z-waitZ);
    }
    const oldX=p.x,oldZ=p.z;
    if(service>0||p.x!==waitX||p.z!==waitZ){
      const cos=Math.cos(c.yaw),sin=Math.sin(c.yaw);
      const lateral=(p.x-c.x)*cos+(p.z-c.z)*sin;
      p.y=0;
      if(service>0){
        if(!lastService||service<lastService){
          doorSide=Math.sign(lateral)||1;lastService=0;
        }
        // Cab-local +Z is aft. Stand outside the panel beside the rear seat.
        const entry=T.MathUtils.smoothstep(service,.70,1.04);
        const reach=doorClearance-.69*entry;
        target.set(c.x+doorSide*reach*cos-rearSeatZ*sin,0,
                   c.z+doorSide*reach*sin+rearSeatZ*cos);
      }else{
        target.set(waitX,0,waitZ);
      }
      bend.copy(target);
      const endLateral=(target.x-c.x)*cos+(target.z-c.z)*sin;
      // At a nose-in stop, go around the bumper on both the approach and the return.
      if(Math.abs(lateral)<doorClearance-.001 && Math.abs(endLateral)>=doorClearance-.001){
        const across=Math.sign(endLateral)*doorClearance-lateral;
        bend.set(p.x+across*cos,0,p.z+across*sin);
      }else if(Math.abs(endLateral)<doorClearance-.001 && Math.abs(lateral)>=doorClearance-.001){
        const across=Math.sign(lateral)*doorClearance-endLateral;
        bend.x+=across*cos;bend.z+=across*sin;
      }
      const firstLeg=p.distanceTo(bend),lastLeg=bend.distanceTo(target),distance=firstLeg+lastLeg;
      // Use the remaining approach time so a rolling cab or a retry can change the endpoint.
      const fraction=lastService<1?Math.min(1,(service-lastService)/(1-lastService)):1;
      const step=service>0?distance*fraction:dt*walkClipSpeed;
      if(step>=distance)p.copy(target);
      else if(step<firstLeg)p.lerp(bend,step/firstLeg);
      else p.copy(bend).lerp(target,(step-firstLeg)/lastLeg);
    }
    const elapsed=service>0?service-lastService:dt;
    lastService=service;
    const dx=p.x-oldX,dz=p.z-oldZ,travel=Math.hypot(dx,dz);
    const walking=service>0||p.x!==waitX||p.z!==waitZ;
    if(travel>.00001||!walking){
      // Keep a continuous heading when a driver pulls away and the rider turns back.
      const bearing=walking?Math.atan2(dx,dz):Math.atan2(goal.x-waitX,goal.z-waitZ);
      const delta=bearing-pivot.rotation.y,arc=Math.atan2(Math.sin(delta),Math.cos(delta));
      pivot.rotation.y+=T.MathUtils.clamp(arc,-7.5*dt,7.5*dt);
    }
    const entering=T.MathUtils.smoothstep(service,.70,1.03);
    p.y=.01+.23*T.MathUtils.smoothstep(curbDistance(p.x,p.z),-.28,.12)-entering*.35;
    pivot.position.copy(p);
    if(!shown)return;
    pivot.children[0].rotation.x=entering*.39;
    if(travel>.00001 && elapsed>0){
      const speed=travel/elapsed;
      // Keep some walking posture for the short dash from sidewalk to door.
      runBlend=.72*T.MathUtils.smoothstep(speed,2.35,4.5);
      const strideLength=T.MathUtils.lerp(walkLength,runLength,runBlend);
      stridePhase=(stridePhase+travel/strideLength)%1;
    }
    gaitWeight=T.MathUtils.clamp(gaitWeight+(walking?1:-1)*dt/.1,0,1);
    poseStride(passenger,gaitWeight,runBlend,stridePhase,dt);
    if(entering>0){
      for(const side of ['Left','Right']){
        const thigh=pivot.getObjectByName('mixamorig'+side+'UpLeg'),shin=pivot.getObjectByName('mixamorig'+side+'Leg');
        if(thigh&&shin){thigh.rotation.x-=entering*.55;shin.rotation.x+=entering*.89;}
      }
    }
  }
  function updateSoles(){
    let count=0,onCrossing=false,walkGround;
    const surface=p=>walkGround??(onCrossing?groundHeight(p.x,p.z):curbDistance(p.x,p.z)>0?.2325:0);
    function shade(point,angle,width,length,opacity){
      const ground=surface(point);
      sole.position.set(point.x,ground+(ground>.01?.010:.033),point.z);
      sole.rotation.y=angle;sole.scale.set(width,1,length);sole.updateMatrix();
      tint.setW(count,opacity);soles.setMatrixAt(count++,sole.matrix);
    }
    function shoePad(point,angle,width,length){
      const ground=surface(point);
      const lift=T.MathUtils.smoothstep(point.y-ground,.018,.18);
      const spread=1+.6*lift;
      shade(point,angle,width*spread,length*spread,1-.98*lift);
    }
    for(const actor of actors){
      if(!actor.pivot.visible)continue;
      onCrossing=!!actor.walker;walkGround=actor===driver?actor.pivot.position.y:actor.path?.ground;
      // Diffuse occlusion from the legs. Fade it where the curb breaks the plane.
      if(actor.middle){
        shade(actor.pivot.position,actor.pivot.rotation.y,.87,1.05,.36);continue;
      }
      actor.hips.getWorldPosition(hipsCenter);
      const clearance=Math.abs(curbDistance(hipsCenter.x,hipsCenter.z));
      shade(hipsCenter,actor.pivot.rotation.y,1.04,1.16,.38*T.MathUtils.smoothstep(clearance,.12,.62));
      for(const foot of actor.feet){
        foot.ball.bone.updateWorldMatrix(true,false);
        heel.copy(foot.heel.local).applyMatrix4(foot.heel.bone.matrixWorld);
        ball.copy(foot.ball.local).applyMatrix4(foot.ball.bone.matrixWorld);
        const angle=Math.atan2(ball.x-heel.x,ball.z-heel.z);
        shoePad(heel,angle,.34,.38);
        shoePad(ball,angle,.38,.4);
      }
    }
    soles.count=count;soles.instanceMatrix.needsUpdate=true;tint.needsUpdate=true;
  }
  for(const [idx,x] of coordinates.entries())for(const [iz,z] of coordinates.slice(0,-1).entries())for(const side of [-1,1]){
    if((x===-144&&side<0)||(x===144&&side>0))continue;
    const seed=idx*3+iz*7+side+1;
    const curb=x+side*ROAD;
    paths.push({curb,side,x:curb+side*1.55,z:z+BLOCK/2,offset:seed*4.7,speed:.85+seed%4*.11,axis:'z'});
    paths.push({curb,side,z:curb+side*1.55,x:z+BLOCK/2,offset:seed*7.3,speed:1.02+seed%3*.1,axis:'x'});
  }
  const original=paths.slice();
  for(let k=1;k<Math.ceil(walkerSlots/7);k++)for(const p of original){
    const lane=((k%3)-1)*.35;
    paths.push({...p,x:p.x+(p.axis==='z'?lane:0),z:p.z+(p.axis==='x'?lane:0),
      offset:p.offset+k*16.37,speed:p.speed*(.85+(k%4)*.075)});
  }
  paths.push(...paths.map(p=>({...p,z:p.z+DOWNTOWN_Z,curb:p.curb+(p.axis==='x'?DOWNTOWN_Z:0),offset:p.offset+13})));
  // Pedestrian traffic follows the raised quay walk. One loop stays on
  // each side of the lamp posts and both remain clear of the vehicle lanes.
  for(const [i,z] of [-527,-481,-433,-387].entries())for(const [j,x] of [192.84,193.13].entries())
    paths.push({x,z,offset:i*17.3+j*12.8,speed:.83+(i+j)%3*.12,axis:'z',ground:.15});
  for(const p of paths){
    p.speed=Math.max(1.05,p.speed*1.26);
    p.span=38;p.sideRoom=p.ground===undefined?.38:.16;
  }
  let nearestRoutes,pippa,searchWalk,previousWalk;
  function beginSearch(cab,bridgeOpen){
    searchWalk=chooseWalk(paths,cab,bridgeOpen,previousWalk);
    if(!searchWalk)return false;
    previousWalk=searchWalk;
    if(!pippa){
      pippa=person(0,'walk');dressPippa(pippa);actors.push(pippa);
    }
    return true;
  }
  function searchPosition(cab,time){
    walkerPosition(searchWalk,cab,time);
    return {x:searchWalk.footX,z:searchWalk.footZ,y:searchWalk.ground??0};
  }
  function endSearch(){searchWalk=null;if(pippa)pippa.pivot.visible=false;}
  function installSidewalkRoutes(solids,walkRoutes=[]){
    paths.push(...walkRoutes);
    for(let i=paths.length-1;i>=0;i--){
      if(!paths[i].heights&&!paths[i].curve&&!fitSidewalkRoute(paths[i],solids))paths.splice(i,1);
    }
    nearestRoutes=indexSidewalkRoutes(paths);tick=-1;
  }
  let active=Array(walkers.length).fill(null),tick=-1,centerX=Infinity,centerZ=Infinity;
  function selectPaths(c,time){
    if(Math.floor(time*2)===tick&&Math.abs(c.x-centerX)<8&&Math.abs(c.z-centerZ)<8)return;
    tick=Math.floor(time*2);centerX=c.x;centerZ=c.z;
    nearestRoutes??=indexSidewalkRoutes(paths);
    const nearby=nearestRoutes(c.x,c.z,walkers.length);
    const newcomers=nearby.filter(p=>!active.includes(p));
    active=active.map(p=>nearby.includes(p)?p:newcomers.shift());
  }
  function walkerPosition(p,c,time){
    const phase=(p.offset+time*p.speed)%(2*p.span);
    const distance=Math.min(phase,2*p.span-phase);
    if(p.curve){
      const point=p.curve.getPoint(distance/p.span);
      p.footX=point.x;p.footZ=point.y;
      return phase;
    }
    const step=distance-p.span/2;
    p.footX=p.x+(p.axis==='x'?step:0);p.footZ=p.z+(p.axis==='z'?step:0);
    if(p.heights){
      p.ground=p.stairs?p.base+p.rise*distance/p.span:project(p.footX,p.footZ,p.ground)?.y+.19;
    }
    const px=p.footX-c.x,pz=p.footZ-c.z,separation=Math.hypot(px,pz);
    const desired=separation>.01?Math.min(1.15,Math.max(0,3.4-separation)):0;
    const tx=desired?desired*px/separation:0,tz=desired?desired*pz/separation:0;
    const dt=time-(p.lastDodge??time);
    if(p.lastDodge===undefined||dt>.5||dt<0){p.dodgeX=0;p.dodgeZ=0;}
    // Give a walker time to step aside. The same position serves the feet and
    // collision query, even if the cab approaches rapidly from outside the view.
    const dx=tx-p.dodgeX,dz=tz-p.dodgeZ;
    const fraction=Math.min(1,Math.min(.1,Math.max(dt,0))*1.85/Math.max(.00001,Math.hypot(dx,dz)));
    p.dodgeX+=dx*fraction;p.dodgeZ+=dz*fraction;p.lastDodge=time;
    // Stay inside the surveyed corridor even when the cab comes up the curb.
    const half=p.span/2,clamp=T.MathUtils.clamp;
    p.footX+=p.axis==='x'?clamp(p.dodgeX,-half-step,half-step):clamp(p.dodgeX,-p.sideRoom,p.sideRoom);
    p.footZ+=p.axis==='z'?clamp(p.dodgeZ,-half-step,half-step):clamp(p.dodgeZ,-p.sideRoom,p.sideRoom);
    return phase;
  }
  function contacts(cab,oldX,oldZ,time,service,cry){
    if(Math.hypot(cab.vx,cab.vz)<2||Math.hypot(cab.x-oldX,cab.z-oldZ)>3)return;
    let touched=false;
    const rightX=Math.cos(cab.yaw),rightZ=Math.sin(cab.yaw);
    function check(body,x,z,i){
      const dx=x-cab.x,dz=z-cab.z;
      if(Math.abs((body.ground||0)-(cab.y||0))>3||Math.abs(dx)>4.5||Math.abs(dz)>4.5){body.touched=false;return;}
      const side=dx*rightX+dz*rightZ,along=dx*rightZ-dz*rightX;
      const advance=(cab.x-oldX)*rightZ-(cab.z-oldZ)*rightX;
      const overlap=Math.abs(side)<1.12&&along<2.38+Math.max(0,-advance)&&along> -2.38-Math.max(0,advance);
      if(overlap&&!body.touched&&time>(body.lastCry??-10)+2.4){
        body.lastCry=time;cry(i,Math.max(-.8,Math.min(.8,side*.65)));
      }
      body.touched=overlap;touched||=overlap;
    }
    selectPaths(cab,time);
    active.forEach((p,i)=>{
      if(!p)return;
      walkerPosition(p,cab,time);
      check(p,p.footX,p.footZ,i);
    });
    for(const [i,{walker:w}] of crossers.entries())check(w,w.x,w.z,i);
    queues?.contacts(cab,time,check,walkers.length+1+crossers.length);
    for(const [i,guest] of marketGuests.entries())check(guest,guest.x,guest.z,walkers.length+30+i);
    if(stopX!==undefined&&!service)check(passenger,passengerFoot.x,passengerFoot.z,walkers.length);
    return touched;
  }
  const frustum=new T.Frustum(),clip=new T.Matrix4(),bounds=new T.Sphere(new T.Vector3(),6.3);
  // Each distinct resident's shaders are ready before the first walker enters the view.
  const warmCostumes=(renderer,camera)=>Promise.all(riders.map(({pivot})=>renderer.compileAsync(pivot,camera,scene)));
  let queues,marketGuests=[];
  const vendors=[];
  function installMarketGuests(guests){
    marketGuests=guests;
    for(const guest of guests){
      if(guest.counter===undefined)continue;
      const actor=person(guest.counter+6,'idle',true);
      const name=guest.counter===1?'think':'talk',clip=T.AnimationClip.findByName(actor.clips,name);
      actor.activity=actor.mix.clipAction(clip);actor.activity.play().setEffectiveWeight(0);
      actor.pivot.position.set(guest.x,.274,guest.z);actor.pivot.rotation.y=(guest.counter-1)*.15;
      actor.pivot.visible=false;vendors.push(actor);actors.push(actor);
    }
  }
  function installTenderCrew(duty){
    const hand=person(0,'walk'),seat=hand.mix.clipAction(hand.clips.find(c=>c.name==='sit_idle')??rigs[1].animations.find(c=>c.name==='sit_idle'));
    const idle=hand.mix.clipAction(hand.clips.find(c=>c.name==='idle'));
    seat.play();idle.play();const hip=new T.Vector3();hand.pivot.name='East Basin coxswain';hand.pivot.visible=false;
    // Seat animation supplies the torso and legs. Fit each two-bone arm to
    // the wheel in the moving launch's coordinate frame.
    const arms=['Left','Right'].map(side=>['Arm','ForeArm','Hand'].map(joint=>hand.pivot.getObjectByName('mixamorig'+side+joint)));
    const {reachWheel}=wheelPose();
    const solePoint=new T.Vector3();
    duty.hand=(visible,p,helm,time,underway)=>{
      const root=hand.pivot;root.visible=visible;if(!visible)return;
      const seated=underway?1:p.sit,walk=p.gait>0?1-seated:0;
      hand.action.setEffectiveWeight(walk);hand.action.time=(p.walked/1.6)%hand.action.getClip().duration;
      idle.setEffectiveWeight(1-seated-walk);idle.time=time%idle.getClip().duration;
      seat.setEffectiveWeight(seated);seat.time=.8;hand.mix.update(0);
      root.position.set(p.x,p.y,p.z);
      const turn=Math.atan2(Math.sin(helm.yaw-p.yaw),Math.cos(helm.yaw-p.yaw));
      root.rotation.set(0,p.yaw+turn*seated,0);
      if(seated)root.quaternion.slerp(helm.rotation,seated);
      if(seated){
        root.updateMatrixWorld(true);hand.hips.getWorldPosition(hip);
        root.position.x+=(helm.x-hip.x)*seated;root.position.y+=(helm.y-hip.y)*seated;root.position.z+=(helm.z-hip.z)*seated;
        root.updateMatrixWorld(true);
        // Between the standing and seated clips the pelvis takes a shorter
        // path than the heels. Keep the actual shoe pads above the deck as
        // it pitches, then fit the arms to the wheel in the corrected pose.
        let clearance=Infinity;
        for(const foot of hand.feet)for(const pad of [foot.heel,foot.ball]){
          solePoint.copy(pad.local).applyMatrix4(pad.bone.matrixWorld);
          helm.boat.worldToLocal(solePoint);clearance=Math.min(clearance,solePoint.y-.782);
        }
        if(clearance<0){root.position.y-=clearance;root.updateMatrixWorld(true);}
        reachWheel(arms[0],helm.left,seated);reachWheel(arms[1],helm.right,seated);
      }
    };
  }
  const guides=[];let guide;
  function guideAt(p,id,time){
    if(!p){if(guide)guide.pivot.visible=false;return;}
    if(guide)guide.pivot.visible=false;
    if(!guides[id]){guides[id]=person(id,'idle');actors.push(guides[id]);}
    guide=guides[id];
    const motion=p.motion??'idle';
    if((guide.motion??'idle')!==motion){
      guide.action.stop();guide.motion=motion;
      guide.action=guide.mix.clipAction(T.AnimationClip.findByName(guide.clips,motion));guide.action.play();
    }
    guide.path={ground:p.y};guide.pivot.visible=true;guide.pivot.position.set(p.x,p.y,p.z);
    guide.pivot.rotation.y=p.yaw||0;guide.mix.setTime(time);
  }
  let studioGuards;
  function studioCrew(interior){
    studioGuards??=[0,2].map(i=>{
      const guard=person(i,'walk');
      guard.pivot.traverse(o=>{
        if(['hoodie','coverall','jacket'].includes(o.name))o.material.color.set('#293e59');
        if(o.name==='pants_long')o.material.color.set('#283844');
      });
      return guard;
    });
    for(const actor of studioGuards){interior.add(actor.pivot);actor.pivot.visible=true;}
    interior.add(driver.pivot);
    const hand=driver.pivot.getObjectByName('mixamorigRightHand');
    const shoulders=['Left','Right'].map(side=>driver.pivot.getObjectByName('mixamorig'+side+'Arm'));
    const outward=new T.Vector3(),left=new T.Vector3();
    return {roots:studioGuards.map(actor=>actor.pivot),grip(position,offset){
      left.setFromMatrixPosition(shoulders[0].matrixWorld);
      outward.setFromMatrixPosition(shoulders[1].matrixWorld).sub(left);
      outward.y=0;outward.normalize();
      position.setFromMatrixPosition(hand.matrixWorld).addScaledVector(outward,offset);
      return driver.pivot.rotation.y;
    },pose(i,p,fx,fz,time){
      const actor=studioGuards[i];actor.pivot.position.set(p.x,0,p.z);
      actor.pivot.rotation.y=Math.atan2(fx,fz);actor.mix.setTime(time*.72+i*.31);
    },release(){
      scene.add(driver.pivot);
      for(const actor of studioGuards)actor.pivot.removeFromParent();
    }};
  }
  return {studioCrew,drawDriver,guideAt,beginSearch,searchPosition,endSearch,repairCrew,contacts,updatePassenger,installSidewalkRoutes,installTenderCrew,installCrossings,warmCostumes,installMarketGuests,installStopQueues(cars){
    queues=stopQueues((...args)=>{const rider=person(...args);actors.push(rider);return rider;},cars);
  },update(c,time,dt,goal,pickup,service,camera,cast=0){
    if(camera)frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    selectPaths(c,time);
    function drawWalker(actor,p){
      if(!p){actor.path=null;actor.pivot.visible=false;return;}
      const phase=walkerPosition(p,c,time),x=p.footX,z=p.footZ;
      const dx=x-actor.pivot.position.x,dz=z-actor.pivot.position.z;
      const moved=actor.path===p&&dt>0&&Math.hypot(dx,dz)>.0001;
      actor.path=p;
      actor.pivot.position.set(x,p.ground??.24,z);
      // The walk rigs face local +Z. The outbound leg travels along the positive street axis.
      if(moved)actor.pivot.rotation.y=Math.atan2(dx,dz);
      else{
        const tangent=p.curve?.getTangent(Math.min(phase,2*p.span-phase)/p.span);
        const heading=tangent?Math.atan2(tangent.x,tangent.y):p.axis==='x'?Math.PI/2:0;
        actor.pivot.rotation.y=heading+(phase<p.span?0:Math.PI);
      }
      bounds.center.set(x,(p.ground??0)+1,z);
      actor.pivot.visible=Math.hypot(x-c.x,z-c.z)<62&&(!camera||frustum.intersectsSphere(bounds));
      // Advance offscreen stride time without evaluating the skeleton. On return
      // the planted foot matches the distance this resident walked out of view.
      const stride=dt*p.speed/walkClipSpeed;
      if(actor.pivot.visible){
        actor.animate(stride+(actor.hiddenStride||0),camera?actor.pivot.position.distanceToSquared(camera.position):0,dt);actor.hiddenStride=0;
      }else{
        actor.hiddenStride=((actor.hiddenStride||0)+stride)%actor.action.getClip().duration;
      }
    }
    if(searchWalk)drawWalker(pippa,searchWalk);
    active.forEach((p,i)=>drawWalker(walkers[i],p===(searchWalk?.source??searchWalk)?null:p));
    for(const actor of crossers){
      const w=actor.walker,pivot=actor.pivot;
      bounds.center.set(w.x,1,w.z);
      pivot.visible=!c.racing&&Math.hypot(w.x-c.x,w.z-c.z)<62&&(!camera||frustum.intersectsSphere(bounds));
      if(!pivot.visible)continue;
      pivot.position.set(w.x,groundHeight(w.x,w.z)+.007,w.z);
      pivot.rotation.y=w.yaw;
      const moving=w.state!=='wait'&&w.state!=='rest'&&!w.yielding;
      actor.walkWeight=T.MathUtils.damp(actor.walkWeight??0,moving?1:0,14,dt);
      actor.walk.setEffectiveWeight(actor.walkWeight).setEffectiveTimeScale(moving?w.speed/walkClipSpeed:0);
      actor.action.setEffectiveWeight(1-actor.walkWeight);
      actor.animate(dt,camera?pivot.position.distanceToSquared(camera.position):0,dt);
    }
    for(const [i,actor] of vendors.entries()){
      const pivot=actor.pivot;bounds.center.set(pivot.position.x,1,pivot.position.z);
      pivot.visible=Math.hypot(c.x-pivot.position.x,c.z-pivot.position.z)<67&&(!camera||frustum.intersectsSphere(bounds));
      if(!pivot.visible)continue;
      const clock=time+i*3.4,blend=.5+.5*Math.sin(clock*.47);
      actor.action.time=clock%actor.action.getClip().duration;actor.action.setEffectiveWeight(1-blend);
      actor.activity.time=clock%actor.activity.getClip().duration;actor.activity.setEffectiveWeight(blend);
      actor.animate(0,camera?pivot.position.distanceToSquared(camera.position):0,dt);
    }
    queues?.update(c,time,dt,camera && frustum,bounds);
    if(!c.sightseeing)updatePassenger(c,time,dt,goal,pickup,service,cast);
    drawDriver(c,dt);
    updateSoles();
  }};
}
