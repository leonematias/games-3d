import {parcelTrim} from './parcel-trim.js';
import * as T from 'three';
import {canvasTexture} from './city.js';

function prism(footprint){
  const pos=[],uv=[],index=[];
  for(let i=0;i<footprint.length;i++){
    const a=footprint[i],b=footprint[(i+1)%footprint.length],first=pos.length/3,span=Math.hypot(b[0]-a[0],b[1]-a[1]);
    pos.push(a[0],-.5,a[1],a[0],.5,a[1],b[0],-.5,b[1],b[0],.5,b[1]);
    uv.push(0,0,0,1,span,0,span,1);index.push(first,first+1,first+2,first+1,first+3,first+2);
  }
  for(const y of [-.5,.5]){
    const k=pos.length/3;pos.push(0,y,0);uv.push(.5,.5);
    for(const p of footprint){pos.push(p[0],y,p[1]);uv.push(p[0]+.5,p[1]+.5);}
    for(let i=0;i<footprint.length;i++){
      const a=k+1+i,b=k+1+(i+1)%footprint.length;
      if(y>0)index.push(k,b,a);else index.push(k,a,b);
    }
  }
  const g=new T.BufferGeometry();g.setIndex(index);g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();return g;
}
export function towerDetails(b){
  const bevel=prism([[-.36,-.50],[.36,-.50],[.50,-.36],[.50,.36],[.36,.50],[-.36,.50],[-.50,.36],[-.50,-.36]]);
  const wedge=prism([[-.48,-.5],[.08,-.5],[.5,.36],[.5,.5],[-.5,.5]]);
  const oval=prism(Array.from({length:24},(_,i)=>[.5*Math.cos(i*Math.PI/12),.5*Math.sin(i*Math.PI/12)]));
  const sheet=canvasTexture(512,512,c=>{
    const pixels=c.createImageData(512,512);let seed=8709;
    for(let y=0;y<512;y++)for(let x=0;x<512;x++){
      seed=Math.imul(seed,1664525)+1013904223|0;
      const seam=x%82<3||y%190<2,grain=(seed>>>25)*.17;
      const value=112+grain+(seam?-22:0)+6*Math.sin(x*.06+Math.cos(y*.024))+4*Math.cos((x+y)*.014);
      const i=(y*512+x)*4;pixels.data.set([value+6,value+5,value+1,255],i);
    }
    c.putImageData(pixels,0,0);
  });
  sheet.wrapS=sheet.wrapT=T.RepeatWrapping;
  const roofing=new T.MeshLambertMaterial({map:sheet});
  roofing.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
    vec3 roofP=(instanceMatrix*vec4(position,1.)).xyz;vMapUv=roofP.xz*.091;`);};
  const hvac=canvasTexture(128,128,c=>{
    c.fillStyle='#959d99';c.fillRect(0,0,128,128);c.fillStyle='#545d5d';c.fillRect(7,7,114,114);
    for(let y=12;y<119;y+=7){c.fillStyle='#9caaa3';c.fillRect(10,y,108,2);}
    c.fillStyle='#747d79';c.fillRect(61,5,5,117);
  });
  const metal=new T.MeshLambertMaterial({map:hvac});
  const section=new T.Shape();
  section.moveTo(-.5,0);section.lineTo(.5,0);section.lineTo(.5,1);section.closePath();
  const shed=new T.ExtrudeGeometry(section,{depth:1,bevelEnabled:false});
  shed.translate(0,0,-.5);
  function northlights(x,y,z,w,d){
    const pitch=d*.156,span=w*.78;
    for(let bay=-2;bay<=2;bay++){
      const ridge=z+bay*pitch;
      b.part(x,y,ridge,pitch,1.85,span,'#849087',Math.PI/2,{g:shed});
      b.part(x,y+.94,ridge-pitch*.5,span-.4,1.36,.09,'#657b79');
      b.part(x,y+1.85,ridge-pitch*.5,span+.22,.13,.28,'#b1afa0');
    }
  }
  // A truncated copper hip carries the lantern. Align the eaves with the facade.
  const hip=new T.CylinderGeometry(.24,.5,1,4,1,false,Math.PI/4).toNonIndexed();
  hip.scale(Math.SQRT2,1,Math.SQRT2);
  hip.computeVertexNormals();
  const steeple=new T.ConeGeometry(.5,1,8,1,false,Math.PI/8).toNonIndexed();
  steeple.computeVertexNormals();
  function exchangeCrown(x,y,z,w,d){
    const crown=parcelTrim(b,x,z);
    const stone='#d1c4a9',bronze='#70644e',copper='#527870';
    crown.part(x,y+.48,z,w+.9,.96,d+.9,stone,0,{g:bevel});
    crown.part(x,y+3.1,z,w*.83,4.3,d*.82,'#485451',0,{m:metal});
    for(const side of [-1,1])for(const pier of [-.39,-.13,.13,.39])
      crown.part(x+w*pier,y+3.12,z+side*d*.42,.76,4.36,.68,stone);
    crown.part(x,y+5.48,z,w*.96,.72,d*.96,bronze);
    crown.part(x,y+10.66,z,w,9.64,d,copper,0,{g:hip});
    // Four stepped corner pavilions spring from the final office piers. Their
    // copper caps remain below the taller lantern as it passes the bridge frame.
    for(const side of [-1,1])for(const end of [-1,1]){
      const px=x+side*w*.41,pz=z+end*d*.41,pw=w*.275,pd=d*.275;
      crown.part(px,y-1.35,pz,pw,8.0,pd,stone,0,{g:bevel});
      crown.part(px,y+2.78,pz,pw+.36,.48,pd+.36,bronze,0,{g:bevel});
      crown.part(px,y+4.65,pz,pw*.84,3.36,pd*.84,'#56635e',0,{g:bevel});
      for(const pier of [-.34,.34])crown.part(px+pier*pw,y+4.64,pz+end*pd*.43,.36,3.5,.28,stone);
      crown.part(px,y+6.42,pz,pw+.09,.44,pd+.09,stone,0,{g:bevel});
      crown.part(px,y+8.55,pz,pw*1.12,3.90,pd*1.12,copper,0,{g:steeple});
    }
    const lanternW=w*.48,lanternD=d*.48;
    crown.part(x,y+15.89,z,lanternW+.56,.82,lanternD+.56,stone,0,{g:bevel});
    crown.part(x,y+22.3,z,lanternW,12,lanternD,'#485451',0,{g:bevel});
    for(const side of [-1,1])for(const pier of [-.32,0,.32]){
      crown.part(x+lanternW*pier,y+22.3,z+side*lanternD*.5,.72,12,.54,stone);
      crown.part(x+side*lanternW*.5,y+22.3,z+lanternD*pier,.54,12,.72,stone);
    }
    crown.part(x,y+28.76,z,lanternW+.65,.92,lanternD+.65,stone,0,{g:bevel});
    // The bridge frames the wide eaves and gallery as the higher finial passes overhead.
    crown.part(x,y+39.22,z,lanternW*1.16,20,lanternD*1.16,copper,0,{g:steeple});
    crown.part(x,y+51.12,z,.37,5,.37,bronze);
    crown.flush();
  }
  const tankCap=new T.ConeGeometry(.5,1,10);
  function wharfTank(x,y,z){
    const iron='#494a42',wood='#916d50';
    for(const side of [-1,1]){
      for(const end of [-1,1])b.part(x+side*1.32,y+1.52,z+end*1.32,.23,3.04,.23,iron);
      b.beam(x-1.32,y+.22,z+side*1.32,x+1.32,y+2.85,z+side*1.32,.11,.12,iron);
      b.beam(x+side*1.32,y+.22,z+1.32,x+side*1.32,y+2.85,z-1.32,.11,.12,iron);
    }
    b.part(x,y+3.04,z,3.95,.26,3.95,iron);
    b.part(x,y+5.07,z,4.2,3.92,4.2,wood,0,{g:b.cylinder});
    for(const band of [3.39,4.42,5.63,6.84])
      b.part(x,y+band,z,4.28,.10,4.28,iron,0,{g:b.cylinder});
    b.part(x,y+7.63,z,4.55,1.2,4.55,'#69746c',0,{g:tankCap});
  }
  function plantScreen(x,y,z,w,d){
    // Separate framed louver bays at equipment scale on the long faces.
    const bays=Math.max(1,Math.round(w/3.2)),bay=w/bays;
    b.part(x,y+1.4,z,w,2.8,d,'#778079');
    for(let i=0;i<bays;i++)for(const side of [-1,1])
      b.part(x-w/2+(i+.5)*bay,y+1.42,z+side*d/2,bay-.12,2.48,.10,'#c3ccc2',0,{m:metal});
    b.part(x,y+2.87,z,w+.18,.14,d+.18,'#86918b');
    for(const side of [-1,1])
      b.part(x+side*w*.46,y+1.4,z,.21,2.8,d+.12,'#75817d');
  }
  function terrace(x,y,z,w,d,g,seed){
    b.part(x,y+.027,z,w-.2,.055,d-.2,'#e2ddc9',0,{m:roofing,g,detailRange:150});
    if(w<8||d<8)return;
    for(let i=0;i<1+seed%3;i++){
      const dx=(i-1)*1.68,dz=(seed%2?1:-1)*d*.39;
      b.part(x+dx,y+.53,z+dz,1.35,.98,1.61,'#d1d4ca',0,{m:metal,detailRange:100});
      b.part(x+dx,y+1.045,z+dz,.83,.08,.83,'#546260',0,{g:b.cylinder,detailRange:100});
    }
    if(w>16&&seed%2){
      b.part(x-w*.34,y+.23,z,1.18,.45,d*.46,'#8e9995',0,{detailRange:100});
      b.part(x-w*.27,y+.21,z-d*.24,w*.21,.43,1.08,'#8e9995',0,{detailRange:100});
    }
  }
  return {bevel,wedge,oval,terrace,northlights,exchangeCrown,wharfTank,plantScreen};
}
