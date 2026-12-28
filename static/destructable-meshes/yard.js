import * as THREE from 'three';

export function buildYard(scene){
  scene.background=new THREE.Color(0xd9b29b);
  scene.fog=new THREE.FogExp2(0xd9b29b,.012);
  scene.add(new THREE.HemisphereLight(0xffe3bf,0x856f60,2));
  const sun=new THREE.DirectionalLight(0xffe5c4,3);
  sun.position.set(-16,24,14);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-34,right:34,top:36,bottom:-36,far:100});
  sun.shadow.normalBias=.03;scene.add(sun);
  function box(w,h,d,x,y,z,color){
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color}));
    mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);return mesh;
  }
  const ground=box(240,.2,240,0,-.1,0,0xbc9981);
  const map=new THREE.TextureLoader().load('/games-3d/mars-shooter/assets/ares-rift/albedo.jpg');
  map.colorSpace=THREE.SRGBColorSpace; map.wrapS=map.wrapT=THREE.RepeatWrapping;map.repeat.set(5,5);
  ground.material.map=map;
  box(28,.18,40,0,-.077,-6,0x998678);
  for(const x of [-13,13]){
    box(.12,.015,39,x,.027,-6,0xeac988);
    for(let z=-26;z<=14;z+=4){
      box(.14,1.12,.14,x, .57,z,0x454d4a);
      box(.16,.16,.16,x,1.15,z,0xf5ac57);
    }
    for(const y of [.48,.96])box(.065,.065,40,x,y,-6,0x5d6057);
  }
  for(let z=-24;z<=12;z+=2)for(const x of [-11.8,11.8])
    box(.65,.012,.07,x,.033,z,0xe1c69c);
  // Layered ridgelines around the yard, tapering into the atmospheric haze.
  for(let i=0;i<54;i++){
    const a=i*2.39996, r=49+11*Math.sin(i*7), h=8+5*Math.cos(i*5);
    const rock=new THREE.Mesh(new THREE.IcosahedronGeometry(1,0),new THREE.MeshStandardMaterial({color:i%2?0x985c48:0x9d6951,flatShading:true}));
    rock.rotation.y=a;rock.scale.set(12+i%8,h,9);rock.position.set(Math.cos(a)*r,-2,Math.sin(a)*r);scene.add(rock);
  }
  for(const x of [-15,15])for(const z of [-20,7]){
    box(.22,5,.22,x,2.5,z,0x454c4a);
    box(1.3,.26,.6,x,5,z,0x343a38);
    box(1.15,.17,.12,x,4.97,z+.3,0xffe4ab);
  }
  return ground;
}
