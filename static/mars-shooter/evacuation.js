import {setRamp} from './rescue-craft.js';
import * as THREE from 'three';
import {createBlastSwarm} from './blast-swarm.js';

// Continuous three-dimensional noise keeps detail attached to the planet and ejecta.
const noiseGLSL=`
float hash3(vec3 p){return fract(sin(dot(p,vec3(17.71,59.37,113.51)))*43758.5453);}
float field(vec3 p){
  vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),
                 mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),
                 mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1)),f.x),f.y),f.z);
}
float dust(vec3 p){return .55*field(p)+.26*field(p*2.1)+.13*field(p*4.3)+.06*field(p*8.2);}
`;

// Two shots: track the launch from the parapet, then follow the shuttle above Mars.
export function createEvacuation(fort,camera,sounds,scene,world,enemies){
  const orbit=new THREE.Scene(),orbitalCamera=new THREE.PerspectiveCamera(45,1,.1,1100);
  orbit.background=new THREE.Color(0x030510);
  orbit.add(new THREE.HemisphereLight(0xe0f2ff,0xa25430,2));
  const sun=new THREE.DirectionalLight(0xffdea7,3);sun.position.set(-20,35,25);orbit.add(sun);
  const planet=new THREE.Mesh(new THREE.SphereGeometry(34,96,64),new THREE.MeshStandardMaterial({color:0xc87549,roughness:1}));
  planet.material.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 land;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nland=position;');
    s.fragmentShader='varying vec3 land;\n'+noiseGLSL+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float band=sin(land.y*.43+sin(land.x*.42)+cos(land.z*.36));
      float terrain=dust(land*.23+band*.36);
      diffuseColor.rgb=mix(vec3(.18,.055,.028),vec3(.84,.39,.16),smoothstep(.22,.8,terrain));
      diffuseColor.rgb*=.9+.18*dust(land*2.);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.76,.68),smoothstep(31.,34.,abs(land.y)));`);
  };
  planet.position.set(0,-26,-49);orbit.add(planet);
  const stars=new Float32Array(3600);for(let i=0;i<stars.length;i++)stars[i]=(Math.random()-.5)*500;
  const sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.BufferAttribute(stars,3));orbit.add(new THREE.Points(sg,new THREE.PointsMaterial({color:0xe4edff,size:.24})));
  const craft=fort.ship.clone(true);craft.visible=true;craft.scale.setScalar(.5);orbit.add(craft);
  // The copied stern ramp is shut during the orbital shot.
  setRamp(craft.getObjectByName('CargoRamp'),0);
  const impact=new THREE.Vector3(0,1,-28.3),normal=impact.clone().sub(planet.position).normalize();
  const bomb=new THREE.Group();orbit.add(bomb);
  const ceramic=new THREE.MeshStandardMaterial({color:0xc7d0c9,roughness:.39,metalness:.4}), graphite=new THREE.MeshStandardMaterial({color:0x26313c,roughness:.39,metalness:.7});
  const stripe=new THREE.MeshStandardMaterial({color:0xd45924,roughness:.45}),ion=new THREE.MeshBasicMaterial({color:0x91ecff});
  function shell(geo,material,y){
    const m=new THREE.Mesh(geo,material);m.position.y=y;bomb.add(m);return m;
  }
  const profile=[[.11,-1.06],[.25,-.86],[.31,-.54],[.32,.36],[.27,.68],[.13,.98],[.025,1.14]];
  shell(new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),24),ceramic,0);
  for(const y of [-.65,-.5,.35,.46])shell(new THREE.CylinderGeometry(.326,.326,.07,24),y>0?stripe:graphite,y);
  const fin=new THREE.Shape();fin.moveTo(.21,-.3);fin.lineTo(.66,-.89);fin.lineTo(.58,-1.03);fin.lineTo(.21,-.87);fin.closePath();
  for(let k=0;k<4;k++){const m=shell(new THREE.ExtrudeGeometry(fin,{depth:.045,bevelEnabled:false}),graphite,0);m.rotation.y=k*Math.PI/2;}
  shell(new THREE.CylinderGeometry(.2,.25,.2,16),graphite,-1.02);shell(new THREE.CylinderGeometry(.15,.15,.05,16),ion,-1.14);
  const exhaust=shell(new THREE.ConeGeometry(.16,1.3,16),new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 v;void main(){gl_FragColor=vec4(mix(vec3(.12,.47,1.),vec3(.84,.99,1.),1.-v.y),pow(1.-v.y,1.5)*.8);}'}),-1.8);exhaust.rotation.z=Math.PI;
  for(let k=0;k<8;k++){
    const a=k*Math.PI/4;const rib=shell(new THREE.BoxGeometry(.055,.39,.045),graphite,-.24);
    rib.position.x=.303*Math.sin(a);rib.position.z=.303*Math.cos(a);rib.rotation.y=a;
    const beacon=shell(new THREE.BoxGeometry(.048,.09,.04),ion,.16);
    beacon.position.x=.324*Math.sin(a);beacon.position.z=.324*Math.cos(a);beacon.rotation.y=a;
  }
  const release=new THREE.Vector3(-3.7,3.2,4.2),trajectory=impact.clone().sub(release).normalize();
  bomb.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),trajectory);
  const blast=new THREE.Group();blast.position.copy(impact);blast.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),normal);orbit.add(blast);
  const clock={value:0};
  const plume=new THREE.MeshStandardMaterial({color:0xffa544,roughness:1});
  plume.onBeforeCompile=s=>{
    s.uniforms.cloudAge=clock;
    s.vertexShader='varying vec3 plumePos;uniform float cloudAge;\n'+noiseGLSL+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      plumePos=position+vec3(modelMatrix[3].x*.07,modelMatrix[3].y*.08,modelMatrix[3].z*.07);
      transformed+=normal*(dust(plumePos*3.+vec3(0.,-cloudAge*.18,0.))-.5)*.72;`);
    s.fragmentShader='varying vec3 plumePos;uniform float cloudAge;\n'+noiseGLSL+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float rolls=dust(plumePos*3.+vec3(0.,-cloudAge*.28,0.));
      float heat=smoothstep(.28,.70,rolls+.23-.075*cloudAge-.12*plumePos.y);
      diffuseColor.rgb=mix(vec3(.09,.055,.043),vec3(.53,.29,.15),rolls);
      diffuseColor.rgb+=mix(vec3(1.,.19,.012),vec3(2.8,1.5,.36),heat)*heat*heat;`);
  };
  const core=new THREE.Mesh(new THREE.IcosahedronGeometry(1,4),plume);blast.add(core);
  const ring=new THREE.Mesh(new THREE.RingGeometry(.93,1,96),new THREE.MeshBasicMaterial({color:0xffcf97,side:THREE.DoubleSide,transparent:true,depthWrite:false}));ring.rotation.x=-Math.PI/2;blast.add(ring);
  const cloud=new THREE.Group();blast.add(cloud);
  const puffGeo=new THREE.IcosahedronGeometry(1,3);
  for(let i=0;i<34;i++){
    const p=new THREE.Mesh(puffGeo,plume),a=i*2.39996,r=Math.sqrt((i+.4)/34);
    p.position.set(1.72*r*Math.cos(a),.65*(1-r*r)+.19*Math.sin(i*4),1.72*r*Math.sin(a));p.rotation.set(i*.73,i*.94,0);
    p.scale.setScalar(.48+.24*(.5+.5*Math.sin(i*6.1)));cloud.add(p);
  }
  const surfaceBlast=new THREE.Group();surfaceBlast.visible=false;scene.add(surfaceBlast);
  const pillar=core.clone(),cap=cloud.clone();surfaceBlast.add(pillar,cap);
  const crowd=createBlastSwarm(world,fort,enemies);surfaceBlast.add(crowd.root);
  const ash=new THREE.Mesh(new THREE.CircleGeometry(1,96),new THREE.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:
    'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:noiseGLSL+`
    varying vec2 v;void main(){float d=length(v-.5)*2.;float n=dust(vec3(v*24.,1.));
    gl_FragColor=vec4(vec3(.073,.040,.031)*(.7+n),.79*(1.-smoothstep(.65,1.,d+.09*n)));}`}));
  ash.rotation.x=-Math.PI/2;ash.position.y=fort.floor+.28;surfaceBlast.add(ash);
  const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:world.glow,color:0xffc071,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));
  halo.position.y=fort.floor+3;surfaceBlast.add(halo);
  let t=0,detonated=false,flattened=false;
  function surfaceAftermath(age){
    surfaceBlast.visible=true;fort.ship.visible=false;crowd.update(age);
    ash.scale.setScalar(Math.max(.01,age*12.5));clock.value=age;
    const height=Math.min(32,age*6.8);
    pillar.position.y=fort.floor+height*.42;pillar.scale.set(.65+age*.28,height*.48,.77+age*.32);
    cap.position.y=fort.floor+height;cap.scale.set(1+age*1.84,1+age*1.36,1+age*1.84);cap.rotation.y=age*.065;
    halo.scale.setScalar(16+age*7);halo.material.opacity=Math.exp(-age*1.15)*1.2;
    const lift=THREE.MathUtils.smoothstep(age,1,5.8);
    camera.position.set(24+lift*18,fort.floor+6+lift*20,45+lift*14);camera.lookAt(0,fort.floor+2+lift*12,3);
    if(age*12.5>30&&!flattened){
      flattened=true;
      for(const child of scene.children)if(!child.isLight&&!child.isCamera&&child!==surfaceBlast&&child!==world.terrain.group&&child!==world.sky&&child!==world.sunSprite&&!child.userData.outwork)child.visible=false;
    }
    if(fort.outworks)fort.outworks(age);
  }
  function step(dt){
    t+=dt;
    if(t<3.5){
      setRamp(fort.hatch,1-THREE.MathUtils.smoothstep(t,0,.84));fort.ship.position.set(0,fort.floor+t*t*2.7,-t*t);fort.ship.rotation.x=-t*.10;
      camera.position.copy(fort.ship.position).add(new THREE.Vector3(11+t,5+t*.7,-14+t*6));camera.lookAt(fort.ship.position);
    }else{
      const u=t-3.5;craft.position.set(-5+u*1.2,4+u*.56,5-u*.8);craft.rotation.set(-.18,-.65,-.12);
      orbitalCamera.aspect=camera.aspect;orbitalCamera.updateProjectionMatrix();
      const fall=THREE.MathUtils.clamp((u-.95)/3,0,1);
      bomb.position.copy(release).lerp(impact,fall*fall);bomb.visible=u>=.95&&fall<1;
      exhaust.scale.y=.75+.16*Math.sin(t*37);exhaust.position.y=-1.14-.65*exhaust.scale.y;
      if(u<.95){orbitalCamera.position.copy(craft.position).add(new THREE.Vector3(4.6,2.3,-6.5));orbitalCamera.lookAt(craft.position);}
      else if(fall<1){
        orbitalCamera.position.copy(bomb.position).add(new THREE.Vector3(3.2+fall*2,1.6,2.9+fall*3));
        orbitalCamera.lookAt(bomb.position);
      }else{orbitalCamera.position.set(13+u*.3,10,23+u*.42);orbitalCamera.lookAt(0,3,-14);}
      blast.visible=fall===1;
      if(blast.visible){if(!detonated){detonated=true;sounds.explosion();}
        const age=u-3.95;clock.value=age;core.scale.set(.3+age*.17,.3+age*.43,.3+age*.17);cloud.scale.setScalar(.3+age*.26);cloud.position.y=age*.65;
        ring.scale.setScalar(1+age*4.4);ring.material.opacity=Math.max(0,1-age/5);plume.color.setHSL(.085,.93,Math.max(.35,.92-age*.12));
      }
    }
    if(t>=7.45&&t<13.85)surfaceAftermath(t-7.45);
    return t>=15.2;
  }
  return {step,orbit,planet,orbitalCamera,surfaceBlast,craft,get inOrbit(){return t>=3.5&&(t<7.45||t>=13.85);}};
}
