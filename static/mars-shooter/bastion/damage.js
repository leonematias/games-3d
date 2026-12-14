import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {lanePoint} from '../spaceport.js';

// Damage belongs to a checkpoint. Rebuild it directly from the wave so a
// skipped cut or a reload leaves the same breaches and burnt-out lights.
export function wreckage(fort,deck){
  let seed=91;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const metal=new T.MeshStandardMaterial({map:deck,color:0x826860,metalness:.48,roughness:.66,side:T.DoubleSide});
  const soot=new T.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,
    vertexShader:`varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
    varying vec2 v;
    void main(){
      float r=length(v)+.11*sin(v.x*12.+sin(v.y*24.))+.055*cos(28.*v.y);
      float coals=pow(max(0.,sin(v.x*46.)*cos(v.y*51.)),16.)*smoothstep(.37,.49,r);
      gl_FragColor=vec4(vec3(.008,.004,.007)+coals*vec3(2.,.31,.035),.92*(1.-smoothstep(.45,.92,r)));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`});
  const groups=[];
  const sites=[
    [[0,13],[1,-6],[3,11]],
    [[1,-11],[1,8],[0,-7],[3,6]],
    [[3,-6],[2,-10],[2,7],[1,14]],
    [[0,-12],[0,11],[2,14],[3,-15],[1,-9]]
  ];
  for(const impacts of sites){
    const group=new T.Group(),scrap=[],ash=[];
    for(const [side,offset] of impacts){
      const angle=-side*Math.PI/2;
      const [x,z]=lanePoint(side,offset,20);
      ash.push(new T.PlaneGeometry(7.1,4.23).rotateX(-Math.PI/2).rotateY(angle).translate(x,5.081,z));
      for(let j=0;j<57;j++){
        const scale=.09+.85*rand()**4;
        const radial=j<6?21.38:18.26+rand()*3.26;
        const [px,pz]=lanePoint(side,offset+(rand()-.5)*4.48,radial);
        const piece=j<6?new T.BoxGeometry(.36,.074,1.03):new T.BoxGeometry(scale,.03+scale*.091,.31*scale);
        piece.rotateX(j<6?.44+rand()*.9:rand()*.27).rotateZ(rand()*.47).rotateY(angle+rand()*(j<6?.59:6));
        piece.translate(px,j<6?5.49:5.12,pz);
        scrap.push(piece);
      }
    }
    for(const [geos,material] of [[scrap,metal],[ash,soot]]){
      const mesh=new T.Mesh(mergeGeometries(geos),material);
      mesh.castShadow=mesh.receiveShadow=material===metal;
      group.add(mesh);geos.forEach(g=>g.dispose());
    }
    group.name='SiegeDamage'+(groups.length+1);fort.root.add(group);groups.push(group);
  }
  return stage=>groups.forEach((g,i)=>g.visible=i<stage);
}
