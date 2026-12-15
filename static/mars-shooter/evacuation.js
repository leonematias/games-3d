import {fallout} from './fallout.js';
import {orbitalProp} from './orbital-prop.js';
import {setRamp} from './rescue-craft.js';
import * as THREE from 'three';
import {frontRadius,createBlastSwarm} from './blast-swarm.js';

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
  craft.traverse(o=>{if(o.geometry?.type==='ConeGeometry'&&o.position.y<0)o.visible=false;});
  const prop=orbitalProp(world.glow),bomb=prop.root;orbit.add(bomb);
  const release=new THREE.Vector3(-3.7,3.2,4.2),trajectory=impact.clone().sub(release).normalize();
  const heading=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),trajectory);
  const blast=new THREE.Group();blast.position.copy(impact);blast.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),normal);orbit.add(blast);
  const surfaceBlast=new THREE.Group();surfaceBlast.visible=false;scene.add(surfaceBlast);
  const cloud=fallout(surfaceBlast,blast,fort.floor);
  const crowd=createBlastSwarm(world,fort,enemies);surfaceBlast.add(crowd.root);
  const ash=new THREE.Mesh(new THREE.CircleGeometry(1,96),new THREE.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:
    'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:noiseGLSL+`
    varying vec2 v;void main(){float d=length(v-.5)*2.;float n=dust(vec3(v*24.,1.));
    float embers=smoothstep(.54,.77,n)*dust(vec3(v*65.,3.));
    vec3 c=vec3(.035,.017,.015)*(.7+n)+vec3(1.63,.146,.009)*embers;
    gl_FragColor=vec4(c,.88*(1.-smoothstep(.57,1.,d+.24*n)));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }`}));
  ash.rotation.x=-Math.PI/2;ash.position.y=fort.floor+.28;surfaceBlast.add(ash);
  const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:world.glow,color:0xffc071,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));
  halo.position.y=fort.floor+3;surfaceBlast.add(halo);
  let t=0,detonated=false,flattened=false;
  function surfaceAftermath(age){
    surfaceBlast.visible=true;fort.ship.visible=false;crowd.update(age);
    ash.scale.setScalar(Math.max(.01,frontRadius(age)));
    halo.position.y=fort.floor+Math.min(28,age*7);
    halo.scale.setScalar(25+age*14);halo.material.opacity=.37*Math.exp(-age*.38);
    halo.renderOrder=2;
    const lift=THREE.MathUtils.smoothstep(age,1,5.8);
    camera.position.set(24+lift*18,fort.floor+6+lift*20,45+lift*14);camera.lookAt(0,fort.floor+2+lift*12,3);
    if(age>2.4&&!flattened){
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
      bomb.quaternion.copy(heading);bomb.rotateY(.4+fall*.83);prop.animate(u-.95);
      if(u<.95){orbitalCamera.position.copy(craft.position).add(new THREE.Vector3(4.6,2.3,-6.5));orbitalCamera.lookAt(craft.position);}
      else if(fall<1){
        const pull=THREE.MathUtils.smoothstep(fall,.25,.87),turn=fall*1.35;
        orbitalCamera.position.copy(bomb.position).add(new THREE.Vector3(-3.75+.84*pull,-.51+1.85*fall,.38+turn*2.35+pull*5));
        orbitalCamera.lookAt(bomb.position.x,bomb.position.y,bomb.position.z+.25-.62*pull);
        orbitalCamera.rotateZ(-.16+.24*pull);
      }else{orbitalCamera.position.set(6+u*.23,9,24+u*.49);orbitalCamera.lookAt(0,4,-19);}
      blast.visible=fall===1;
      if(blast.visible){if(!detonated){detonated=true;sounds.explosion();}
        cloud(u-3.95);
      }
    }
    if(t>=7.45&&t<13.85)surfaceAftermath(t-7.45);
    return t>=15.2;
  }
  // Use the actual orbit and surface materials. This deliberately bypasses
  // step() so loading cannot fire cues, move the rescue craft or level the fort.
  function prime(draw){
    const view=camera.clone();
    view.position.set(4,5,19);view.lookAt(0,1,-14);
    cloud(1.2);draw(orbit,view);
    surfaceBlast.visible=true;
    try{
      view.position.set(12,fort.floor+4,38);view.lookAt(0,fort.floor+3,3);
      draw(scene,view);
    }finally{surfaceBlast.visible=false;}
  }
  return {step,prime,orbit,planet,orbitalCamera,surfaceBlast,craft,get inOrbit(){return t>=3.5&&(t<7.45||t>=13.85);}};
}
