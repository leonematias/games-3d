import * as T from 'three';
import {BLOCK, DOWNTOWN_Z, ROAD, coordinates} from './streets.js';
import {downtownTexture} from './downtown-batches.js';

// Atlas order. Each tile is a different work site, oriented in road metres.
// The last two columns locate the inlet along its straight curb and on its side.
const works = [
  [72,108,true,-19,1], [72,36,true,17,-1], [72,-36,true,14,1],
  [36,0,false,-17,-1], [36,72,false,21,1], [0,36,true,-14,-1],
  [-36,0,false,18,-1], [36,-72,false,-20,1]
];

export function financialPavement(asphalt, batches) {
  const size = 315, half = size / 2, length = BLOCK - 2 * ROAD;
  const edges = [-half,...coordinates.flatMap(c => [c-ROAD,c+ROAD]),half];
  const positions = [], normals = [], grainUV = [], workUV = [], indices = [];
  for (let i=1; i<edges.length; i++) for (let j=1; j<edges.length; j++) {
    const left=edges[i-1], right=edges[i], top=edges[j-1], bottom=edges[j];
    const cx=(left+right)/2, cz=(top+bottom)/2;
    const tile=works.findIndex(([x,z]) => Math.abs(x-cx)<.01 && Math.abs(z-cz)<.01);
    const start=positions.length/3;
    for (const [x,z] of [[left,top],[left,bottom],[right,bottom],[right,top]]) {
      positions.push(x,0,z);
      normals.push(0,1,0);
      grainUV.push(.5+x/size,.5-z/size);
      if (tile<0) {
        workUV.push(.5/1024,1-.5/1536); // Neutral padding, sampled at the same texel.
      } else {
        const vertical=works[tile][2];
        const u=.5+(vertical ? x-cx : cz-z)/(2*ROAD);
        const v=.5+(vertical ? z-cz : x-cx)/length;
        workUV.push((tile%4+u)/4,1-(Math.floor(tile/4)+v)/2);
      }
    }
    indices.push(start,start+1,start+2,start,start+2,start+3);
  }
  const geometry=new T.BufferGeometry();
  for (const [name,data,n] of [['position',positions,3],['normal',normals,3],['uv',grainUV,2],['workUv',workUV,2]])
    geometry.setAttribute(name,new T.Float32BufferAttribute(data,n));
  geometry.setIndex(indices);
  const finish=downtownTexture('financial-pavement.webp');
  finish.wrapS=finish.wrapT=T.ClampToEdgeWrapping;
  const material=new T.MeshLambertMaterial({map:asphalt,color:'#ddd9d1'});
  // The sRGB atlas is centred on #505050 (0.08021982 in linear light).
  // Multiply the existing aggregate before Lambert lighting and shadowing.
  material.onBeforeCompile=shader=>{
    shader.uniforms.roadFinish={value:finish};
    shader.vertexShader='attribute vec2 workUv; varying vec2 vWorkUv;\n'+shader.vertexShader
      .replace('#include <uv_vertex>','#include <uv_vertex>\n vWorkUv=workUv;');
    shader.fragmentShader='uniform sampler2D roadFinish; varying vec2 vWorkUv;\n'+shader.fragmentShader
      .replace('#include <map_fragment>','#include <map_fragment>\n diffuseColor.rgb *= texture2D(roadFinish,vWorkUv).rgb / 0.08021982;');
  };
  const road=new T.Mesh(geometry,material);
  road.name='Financial district pavement';road.position.z=DOWNTOWN_Z;road.receiveShadow=true;

  // A 40.5 cm concrete channel already follows these curbs. Seat the iron in it.
  const iron={shadow:false};
  for (const [cx,cz,vertical,along,side] of works) {
    const lateral=side*(ROAD-.205), yaw=vertical ? 0 : Math.PI/2;
    const x=cx+(vertical ? lateral : along), z=DOWNTOWN_Z+cz+(vertical ? along : -lateral);
    batches.part(x,.016,z,.38,.008,1.04,'#474843',yaw,iron);
    batches.part(x,.021,z,.307,.004,.94,'#262926',yaw,iron);
    for (let k=-4;k<=4;k++) {
      const offset=k*.102;
      batches.part(x+(vertical ? 0 : offset),.025,z+(vertical ? offset : 0),.304,.005,.037,'#676760',yaw,iron);
    }
  }
  return road;
}
