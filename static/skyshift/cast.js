import {buildCab} from './night-fleet.js';
import {trafficFleet,lowHull} from './traffic-fleet.js';
import {fitDriver} from './luz.js';
import {sunDirection} from './district.mjs';
import {rampTraffic} from './interchange.js';
import {streams} from './lanes.js';
import * as T from 'three';
import {GLTFLoader} from '../castle-siege/vendor/GLTFLoader.js';
import {prepareResident} from '../golden-fare/resident-batches.js';
import {mergeGeometries} from '../destructable-meshes/vendor/BufferGeometryUtils.js';
import {mesh,paint,fleet,berth,docks} from './world.js';

const dir='/games-3d/static/golden-fare/assets/';
const loader=new GLTFLoader();
const shadowTex=paint(128,128,c=>{
  const g=c.createRadialGradient(64,64,4,64,64,64);
  g.addColorStop(0,'#101b26cc');g.addColorStop(.61,'#12172166');g.addColorStop(1,'#16182400');
  c.fillStyle=g;c.fillRect(0,0,128,128);
});
function shade(group,w,d){
  const o=mesh(group,new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false}),0,.055,0);
  o.rotation.x=-Math.PI/2;return o;
}
function actor(scene,asset){
  const {scene:body,animations}=prepareResident(asset);
  const root=new T.Group();root.add(body);scene.add(root);shade(root,1.1,1);
  body.traverse(o=>{
    if(o.isMesh){
      // Skip small accessories in the deck shadow. Keep animated clothing.
      o.castShadow=(o.geometry.index?.count||o.geometry.attributes.position.count)>1500;
      o.frustumCulled=false;
      // Cool edge light from the boarding rails and warm bounce from stalls.
      o.material=o.material.clone();
      o.material.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
          float rim=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
          vec3 facing=inverseTransformDirection(normal,viewMatrix);
          vec3 bounce=mix(vec3(.025,.082,.18),vec3(.69,.26,.068),smoothstep(-.6,.8,facing.x));
          outgoingLight+=diffuseColor.rgb*vec3(.32,.23,.21)+bounce*rim*rim*1.45;
          #include <opaque_fragment>
        `);
      };
    }
    if(/^(toolbox|wrench|clipboard)/.test(o.name))o.visible=false;
  });
  const mixer=new T.AnimationMixer(body);
  let action;
  function play(name,rate=1){
    const next=mixer.clipAction(animations.find(a=>a.name===name));
    if(action!==next){
      action?.fadeOut(.15);next.reset().fadeIn(.15).play();action=next;
    }
    next.timeScale=rate;
  }
  play('idle');
  return {root,body,play,mixer};
}
// Two hot cores and two transparent sleeves in one draw. Local +Z is aft.
const plume=new T.CylinderGeometry(1,1,1,32,18,true).translate(0,.5,0).rotateX(Math.PI/2);
function exhaust(car,end,ports){
  const material=new T.ShaderMaterial({
    uniforms:{clock:{value:0},power:{value:0}},
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    blending:T.AdditiveBlending,
    vertexShader:`
      uniform float clock,power;
      varying vec2 st;
      varying float core;
      void main(){
        st=uv;core=float(gl_InstanceID%2);
        float phase=clock*25.+float(gl_InstanceID);
        float f=st.y;
        float ripple=sin(phase-f*27.)*.055+sin(phase*1.53-f*49.)*.04;
        vec3 p=position;
        p.xy*=vec2(.286,.048)*mix(1.,.61,core)*(1.+.35*power*sin(f*3.14))*
              (1.-pow(f,1.7)*.91)*(1.+ripple*f);
        p.z*=(.16+power*1.88)*(1.+.06*sin(phase))*mix(1.,.71,core);
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform float clock,power;
      varying vec2 st;
      varying float core;
      void main(){
        float f=st.y;
        float flow=.85+.15*sin(36.*f-clock*27.);
        float streak=.84+.16*sin(st.x*94.25+f*3.+clock*4.);
        vec3 c=mix(vec3(.06,.34,1.),vec3(.21,.87,1.),core);
        c=mix(c,vec3(.85,1.,1.),(1.-smoothstep(.0,.38,f))*core);
        float brightness=(.42+.44*power)*flow*streak*(1.-smoothstep(.18,1.,f));
        gl_FragColor=vec4(c,brightness);
      }`
  });
  const jets=new T.InstancedMesh(plume,material,ports.length*4);
  let i=0;
  for(const side of [-1,1])for(const [x,y,width,angle] of ports){
    const m=new T.Matrix4().makeRotationZ(side*angle);
    m.scale(new T.Vector3(width/.55,1,1)).setPosition(side*x,y,end+.088);
    jets.setMatrixAt(i++,m);jets.setMatrixAt(i++,m);
  }
  jets.frustumCulled=false;car.add(jets);
  return (power,time)=>{
    jets.visible=power>.02;
    material.uniforms.power.value=power;
    material.uniforms.clock.value=time;
  };
}
// Project the reflected ray onto the nearest side of a box around each
// vehicle. Window coordinates stay fixed as the cab changes height or banks.
export function reflectCity(cabs,windows){
  const sun=new T.Vector3(...sunDirection).normalize();
  for(const {car} of cabs)car.traverse(o=>{
    if(!o.isMesh||!['Paint','Glass','Body'].includes(o.name))return;
    o.material.onBeforeCompile=shader=>{
      shader.uniforms.offices={value:windows};
      shader.uniforms.keyDir={value:sun};
      shader.uniforms.glazing={value:o.name==='Glass'?1:0};
      shader.fragmentShader='uniform sampler2D offices; uniform vec3 keyDir; uniform float glazing;\n'+
        shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 V=normalize(vViewPosition);
        vec3 N=inverseTransformDirection(normal,viewMatrix);
        vec3 R=inverseTransformDirection(reflect(-V,normal),viewMatrix);
        vec3 P=cameraPosition-inverseTransformDirection(V,viewMatrix)*length(vViewPosition);
        vec3 h=P+R*(32./max(.35,max(abs(R.x),abs(R.z))));
        vec2 facade=vec2(mix(h.x,h.z,smoothstep(-.1,.1,abs(R.x)-abs(R.z))),h.y);
        vec3 lamps=texture2D(offices,facade/vec2(84.,78.)).rgb;
        float openSky=smoothstep(.13,.8,R.y)*smoothstep(110.,445.,P.y);
        float edge=1.-clamp(dot(normal,V),0.,1.);
        float line=exp(-abs(sin(h.y*.071))*14.);
        vec3 blue=vec3(.064,.55,1.),amber=vec3(1.,.36,.093);
        vec3 city=lamps.r*amber+lamps.b*blue+line*mix(blue,amber,smoothstep(-.3,.3,R.x))*.7;
        vec3 reflection=mix(city,vec3(.22,.32,.62),openSky);
        reflection+=vec3(1.,.48,.14)*pow(max(dot(R,keyDir),0.),32.)*smoothstep(140.,360.,P.y);
        outgoingLight+=reflection*(.044+.131*glazing+.24*edge*edge);
        outgoingLight+=vec3(.014,.069,.103)*max(-N.y,0.)*edge;
        #include <opaque_fragment>
      `);
    };
  });
}

// The near contact and the longer reflection share the existing pad draw.
// Tail bars face aft. The two cyan pools sit under the lift assemblies.
const pool=paint(256,512,(c,w,h)=>{
  function light(x,y,rx,ry,rgb){
    c.save();c.translate(x,y);c.scale(rx,ry);
    const g=c.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,rgb+'f2');g.addColorStop(.28,rgb+'86');g.addColorStop(1,rgb+'00');
    c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
  }
  light(w/2,h/2,118,180,'#061122');
  for(const x of [82,174]){
    for(const y of [175,326])light(x,y,52,84,'#16ecff');
    light(x,419,22,90,'#2acbff');
  }
  light(128,405,55,62,'#ff3914');
});
export function taxi(scene,spec,i){
  const {car,end,bow,blades,board,ports}=buildCab(spec);
  const jets=exhaust(car,end,ports);
  const local=new T.Vector3();
  function update(power,time,dt,parked=false,walker=null){
    jets(power,time);
    blades.position.y=T.MathUtils.damp(blades.position.y,parked?0:.48,10,dt);
    blades.visible=blades.position.y<.417;
    if(!board)return;
    if(!walker){board(null,dt);return;}
    car.worldToLocal(local.copy(walker));
    const beside=Math.abs(local.y)<2&&Math.abs(local.z)<1.85&&Math.abs(local.x)<2.7;
    board(beside?Math.sign(local.x):0,dt);
  }
  scene.add(car);car.position.copy(berth(0,i));
  const pad=shade(scene,4.8,8.6);pad.material.map=pool;pad.position.set(spec.x,docks[0].y+.068,-6);
  const distant=new T.Group(),[[shell],[trim],[lamps]]=lowHull(spec.name);
  scene.add(distant);
  mesh(distant,shell,new T.MeshLambertMaterial({color:spec.color}),0,-.67,0);
  mesh(distant,mergeGeometries([trim,lamps]),new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),0,-.67,0);
  distant.visible=false;
  return {car,pad,update,distant,length:end-bow};
}
// Through traffic and climbing or descending cars share one set of
// instanced pieces for near and far cars, including running lights.
function traffic(scene,tram,cabs){
  const ramps=rampTraffic(),cars=[...ramps.cars],trams=[];
  for(const {layer,j,along,track,y,dir} of streams){
    if(along&&j<2&&(layer===2||layer===8))continue;
    for(let i=0;i<23;i++){
      cars.push({along,track,y,dir,speed:25+(layer*13+j*7)%29,offset:i*65+Math.sin(i*333+j)*14+j*34,
        pos:new T.Vector3()});
    }
  }
  const parts=[];
  function piece(geo,mat,x,y,z){
    geo.translate(x,y,z);
    const instances=new T.InstancedMesh(geo,mat,cars.length);
    instances.instanceMatrix.setUsage(T.DynamicDrawUsage);instances.frustumCulled=false;
    scene.add(instances);parts.push(instances);
  }
  const models=trafficFleet(scene,cars,cabs);
  const batches=[parts,models.batches];
  // Camera-facing navigation lamps keep oncoming traffic legible in fog.
  const lamps=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      varying vec2 st;
      varying vec3 tint;
      void main(){
        mat4 car=modelViewMatrix*instanceMatrix;
        float rear=sign(car[2].z);
        vec4 p=car*vec4(0.,.1,rear*2.52,1.);
        st=uv*2.-1.;
        tint=mix(vec3(.43,.82,1.),vec3(1.,.085,.035),step(0.,rear));
        tint*=smoothstep(5.,32.,-p.z)*smoothstep(.16,.78,abs(car[2].z))*(1.-smoothstep(128.,318.,-p.z));
        p.xy+=position.xy;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 st;
      varying vec3 tint;
      void main(){
        float falloff=exp(-5.*dot(st,st));
        gl_FragColor=vec4(tint,falloff*.68);
      }`
  });
  piece(new T.PlaneGeometry(7.8,3.6),lamps,0,0,0);
  // One fading pair of navigation trails per visible car. The soft tail is
  // painted on geometry so its depth test still works beside tall buildings.
  const trail=paint(128,128,c=>{
    for(const x of [34,94]){
      const g=c.createLinearGradient(0,0,0,128);
      g.addColorStop(0,'#ff335000');g.addColorStop(.7,'#ff295744');g.addColorStop(1,'#ffeff5fa');
      c.shadowBlur=13;c.shadowColor='#ff164b';c.fillStyle=g;
      c.beginPath();c.moveTo(x,0);c.lineTo(x-9,128);c.lineTo(x+9,128);c.fill();
    }
  });
  const streak=new T.MeshBasicMaterial({
    map:trail,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,blending:T.AdditiveBlending
  });
  // In passing range let the lights on the hull carry direction. The
  // longer tracers only need to show the distant route through the haze.
  streak.onBeforeCompile=shader=>{
    shader.vertexShader='varying float strength;\n'+shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\nstrength=smoothstep(9.,37.,-mvPosition.z);');
    shader.fragmentShader='varying float strength;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',
      'diffuseColor.a*=strength;\n#include <opaque_fragment>');
  };
  piece(new T.PlaneGeometry(3,6).rotateX(Math.PI/2),streak,0,.12,5.49);
  for(let i=0;i<5;i++){
    const model=tram.clone();model.scale.setScalar(.012);scene.add(model);
    trams.push({model,pos:model.position,speed:27,dir:i%2?-1:1,along:false,tram:true});
  }
  const dummy=new T.Object3D();
  const clip=new T.Matrix4(),view=new T.Frustum(),bounds=new T.Sphere(new T.Vector3(),9);
  function update(t,render=false,camera){
    if(render)for(const batch of batches)for(const p of batch)p.count=0;
    if(render)view.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    cars.forEach(c=>{
      if(!c.route){
        const path=((c.offset+1500+c.speed*t)%1500-750)*c.dir;
        c.pos.set(c.along?c.track:path,c.y,c.along?path-450:c.track);
      }
      if(!render)return;
      // Keep every car in the simulation and in the stereo mixer.
      bounds.center.copy(c.pos);
      const d2=camera.position.distanceToSquared(c.pos);
      if(!view.intersectsSphere(bounds)||d2>610*610)return;
      dummy.position.copy(c.pos);
      const yaw=c.along?(c.dir===1?Math.PI:0):-c.dir*Math.PI/2;
      dummy.rotation.set(c.pitch||0,yaw+(c.yaw||0),0,'YXZ');
      dummy.updateMatrix();
      for(const p of parts)p.setMatrixAt(p.count++,dummy.matrix);
      models.draw(c,dummy.matrix,d2);
    });
    if(render)for(const batch of batches)for(const p of batch){
      p.instanceMatrix.needsUpdate=true;
      if(p.instanceColor)p.instanceColor.needsUpdate=true;
    }
    trams.forEach(({pos},i)=>pos.set(((t*27+i*106+103)%540-270)*(i%2?-1:1),306-i*47-(i===4?6:0),-150-i*150));
  }
  function hit(p){
    return trams.some(({pos:q})=>Math.abs(q.x-p.x)<19&&Math.abs(q.z-p.z)<3.5&&Math.abs(q.y+2.4-p.y)<3.4)
      ||cars.some(({pos:q,along})=>Math.abs(q.y-p.y)<1.65&&Math.abs(q.z-p.z)<(along?4.4:2.9)&&Math.abs(q.x-p.x)<(along?2.9:4.4));
  }
  return {update,hit,ramps,vehicles:[...cars,...trams]};
}
export async function cast(scene){
  const assets=await Promise.all([
    loader.loadAsync(dir+'northline-tram.glb'),
    ...['mechanic-jo','ground-crew-felix','coach-bea'].map(n=>loader.loadAsync('/games-3d/character/api/characters/'+n+'/glb')),
    new T.TextureLoader().loadAsync(dir+'meridian-reflection.webp'),
    new T.ImageLoader().loadAsync('/games-3d/static/skyshift/assets/luz.jpg')
  ]);
  const [tram,driver,porter,mechanic,env,portrait]=assets;
  env.mapping=T.EquirectangularReflectionMapping;env.colorSpace=T.SRGBColorSpace;scene.environment=env;
  const cabs=fleet.map((s,i)=>taxi(scene,s,i));
  // One low-poly shadow pass for the parked fleet. Align it to the berths
  // when the driver changes station. No moving flight shadows on the deck.
  const hull=mergeGeometries([
    new T.BoxGeometry(2.05,.76,4.42).translate(0,.54,0),
    new T.BoxGeometry(1.82,.57,2.57).translate(0,1.19,0),
    new T.BoxGeometry(.89,.26,.33).translate(0,1.62,0)
  ]);
  const shadows=new T.InstancedMesh(hull,new T.MeshBasicMaterial({colorWrite:false,depthWrite:false}),cabs.length);
  scene.add(shadows);shadows.castShadow=true;shadows.frustumCulled=false;
  const matrix=new T.Matrix4();
  function parkShadows(){
    shadows.count=0;
    for(const [i,{car,pad}] of cabs.entries()){
      if(!pad.visible||pad.parent!==shadows.parent)continue;
      matrix.makeScale(1,1,cabs[i].length/4.42);
      matrix.setPosition(car.position);
      shadows.setMatrixAt(shadows.count++,matrix);
    }
    shadows.instanceMatrix.needsUpdate=true;
  }
  const people=[driver,porter,mechanic].map(a=>actor(scene,a));
  fitDriver(people[0],portrait);
  // Keep the cap visible against the cool station wall.
  people[2].body.traverse(o=>{
    if(o.isMesh&&/baseball_cap|hoodie/.test(o.name)){
      o.material.color.set(o.name.includes('cap')?'#ff7b24':'#27778a');
    }
  });
  return {people,cabs,parkShadows,shadows,createTraffic:()=>traffic(scene,tram.scene,cabs)};
}
