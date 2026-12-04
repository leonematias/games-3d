import * as T from 'three';
import {walkStructure} from './sightseeing.js';
import {cityVisibility} from './city-visibility.js';
import {canvasTexture} from './city.js';

const assets='/games-3d/static/golden-fare/assets/';
export function downtownTexture(file){
  const t=new T.TextureLoader().load(file.startsWith('/')?file:assets+file);
  t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;return t;
}
// Give every tower the same real-world floor height and window width through setbacks.
export function facadeMaterial(file,tileWidth,tileHeight,glass=false){
  const map=downtownTexture(file);
  const m=glass?new T.MeshStandardMaterial({map,roughness:.31,metalness:.39,envMapIntensity:.94}):new T.MeshLambertMaterial({map});
  const rooms=glass?downtownTexture('office-interiors.webp'):null;
  m.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
      vec3 size=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      float span=abs(normal.x)>.5?size.z:size.x;
      vMapUv=uv*vec2(max(1.,floor(span/${tileWidth.toFixed(2)}+.5)),max(.25,floor(size.y/${tileHeight.toFixed(2)}*4.+.5)/4.));`);
    if(glass){
      shader.uniforms.officeRooms={value:rooms};
      shader.vertexShader='varying vec3 streetEye; varying float blockSeed;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        vec3 worldPos=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
        vec3 faceNormal=normalize(mat3(instanceMatrix)*normal);
        vec3 tangent=normalize(vec3(faceNormal.z+.000001,0.,-faceNormal.x));
        vec3 eye=cameraPosition-worldPos;
        streetEye=vec3(dot(eye,tangent),eye.y,max(.5,abs(dot(eye,faceNormal))));
        blockSeed=dot(instanceMatrix[3].xz,vec2(.0193,.0331));`);
      shader.fragmentShader='uniform sampler2D officeRooms; varying vec3 streetEye; varying float blockSeed;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
        vec2 panes=vMapUv*vec2(8.,6.),f=fract(panes),windowId=floor(panes);
        float nearDetail=1.-smoothstep(.09,.28,max(length(dFdx(panes)),length(dFdy(panes))));
        if(nearDetail>.002){
        float type=floor(fract(sin(dot(windowId,vec2(41.13,72.57))+blockSeed*93.1)*2157.32)*6.);
        vec2 inside=clamp((f-vec2(.06,.25))/vec2(.88,.66)+clamp(streetEye.xy/streetEye.z,-2.,2.)*vec2(.087,.055),.025,.975);
        vec2 tile=vec2(mod(type,3.),floor(type/3.));
        vec3 room=texture2D(officeRooms,(tile+inside)/vec2(3.,2.)).rgb;
        float aperture=smoothstep(.036,.084,min(f.x,1.-f.x))*smoothstep(.24,.36,f.y)*(1.-smoothstep(.86,.96,f.y));
        float incidence=streetEye.z/max(.5,length(streetEye));
        diffuseColor.rgb=mix(diffuseColor.rgb,room*(.68+.2*mod(type,2.)),aperture*nearDetail*incidence*.66);}`);
    }
  };
  m.customProgramCacheKey=()=>file+tileWidth+tileHeight;
  return m;
}
export function districtBatches(scene){
  const visibility=cityVisibility(scene);
  const cube=new T.BoxGeometry(1,1,1),flat=new T.PlaneGeometry(1,1),cylinder=new T.CylinderGeometry(.5,.5,1,10);
  const ordinary=new T.MeshLambertMaterial(),groups=new Map(),near=[],dummy=new T.Object3D();
  const labelMaps=new Map(),up=new T.Vector3(0,1,0),a=new T.Vector3(),b=new T.Vector3();
  function submit(g,m,col,x,y,z,range,shadow){
    const span=g.userData.streetTree?48:96,cx=Math.floor(x/span),cz=Math.floor(z/span);
    const key=[g.uuid,m.uuid,range,range?cx+','+cz:'world',shadow].join('/');
    if(!groups.has(key))groups.set(key,{g,m,range,shadow,poses:[],colors:[]});
    dummy.position.set(x,y,z);dummy.updateMatrix();
    const batch=groups.get(key);batch.poses.push(dummy.matrix.clone());batch.colors.push(col);
  }
  function part(x,y,z,w,h,d,col,yaw=0,{g=cube,m=ordinary,nearby=false,detailRange=nearby?133:0,shadow=true}={}){
    if((g===cube||g===cylinder)&&y-h/2<(z< -580?10:3))walkStructure(scene,x,y,z,w,h,d,yaw,g===cylinder);
    dummy.rotation.set(0,yaw,0);dummy.scale.set(w,h,d);submit(g,m,col,x,y,z,detailRange,shadow);
  }
  function beam(x0,y0,z0,x1,y1,z1,width,depth,col,nearby=false){
    a.set(x0,y0,z0);b.set(x1,y1,z1).sub(a);
    dummy.scale.set(width,b.length(),depth);dummy.quaternion.setFromUnitVectors(up,b.normalize());
    submit(cube,ordinary,col,(x0+x1)/2,(y0+y1)/2,(z0+z1)/2,nearby?133:0,true);
  }
  function label(title,subtitle,bg,fg,font='serif',subSize=30){
    const key=[title,subtitle,bg,fg,font,subSize].join('/');
    if(labelMaps.has(key))return labelMaps.get(key);
    const tex=canvasTexture(1024,192,c=>{
      c.fillStyle=bg;c.fillRect(0,0,1024,192);c.strokeStyle=fg;c.lineWidth=2;c.strokeRect(11,10,1002,172);
      c.textAlign='center';c.textBaseline='middle';c.fillStyle=fg;c.font='600 '+(subtitle?67:81)+'px '+font;
      c.fillText(title,512,subtitle?77:98,962);
      if(subtitle){c.font=(subSize>30?'700 ':'500 ')+subSize+'px sans-serif';c.fillText(subtitle,512,145,950);}
    });
    const m=new T.MeshLambertMaterial({map:tex});labelMaps.set(key,m);return m;
  }
  function finish(){
    for(const g of groups.values()){
      const o=new T.InstancedMesh(g.g,g.m,g.poses.length);
      g.poses.forEach((m,i)=>{o.setMatrixAt(i,m);o.setColorAt(i,new T.Color(g.colors[i]));});
      o.castShadow=g.shadow;o.receiveShadow=true;o.computeBoundingSphere();scene.add(o);
      visibility.add(o);
      if(g.range){
        o.computeBoundingBox();
        near.push({o,box:o.boundingBox,limit:g.range});
      }
    }
    groups.clear();
  }
  function update(cab){
    for(const c of near){
      const dx=Math.max(0,c.box.min.x-cab.x,cab.x-c.box.max.x),dz=Math.max(0,c.box.min.z-cab.z,cab.z-c.box.max.z);
      const range=c.limit+(c.o.visible?9:0);c.o.visible=dx*dx+dz*dz<range*range;
    }
  }
  function withDetailAt(x,z,render){
    const previous=near.map(entry=>entry.o.visible);
    try{update({x,z});render();}
    finally{near.forEach((entry,i)=>{entry.o.visible=previous[i];});}
  }
  return {scene,part,beam,label,cube,flat,cylinder,finish,update,withDetailAt};
}
