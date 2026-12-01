import * as T from 'three';
import {downtownTexture} from './downtown-batches.js';

// These low workshops sit beyond the commuter platform. Their roofs remain
// below the protected sightline from the harbor to the ferry headhouse.
export function railwayWorkshops(b){
  const positions=[],normals=[],uv=[],indices=[];
  const map=downtownTexture('carriage-sheds.webp');
  const surface=new T.MeshLambertMaterial({map});
  function bay(x,z,u,v,width,height,yaw,tile){
    const cx=x+u*Math.cos(yaw)+v*Math.sin(yaw);
    const cz=z-u*Math.sin(yaw)+v*Math.cos(yaw);
    const base=positions.length/3;
    for(const [across,up] of [[0,0],[1,0],[1,1],[0,1]]){
      const dx=(across-.5)*width;
      positions.push(cx+dx*Math.cos(yaw),.19+up*height,cz-dx*Math.sin(yaw));
      normals.push(Math.sin(yaw),0,Math.cos(yaw));
      uv.push((tile%2+.005+across*.990)/2,(1-Math.floor(tile/2)+.006+up*.988)/2);
    }
    indices.push(base,base+1,base+2,base,base+2,base+3);
  }
  function add(x,z,seed){
    b.part(x,2.52,z,22.98,5.21,13.98,'#936e53');
    // Masonry piers and steel lintels stand in front of the glazed bays.
    for(const [face,yaw] of [0,Math.PI/2,Math.PI,-Math.PI/2].entries()){
      const side=face%2===1,edge=side?11.51:7.01,span=side?14:23,count=side?2:4;
      const width=span/count,cs=Math.cos(yaw),sn=Math.sin(yaw);
      function trim(u,y,v,w,h,depth,tint){b.part(x+u*cs+v*sn,y,z-u*sn+v*cs,w,h,depth,tint,yaw);}
      for(let i=0;i<count;i++){
        const u=(i+.5)*width-span/2,tile=(i+seed+face)%4;
        bay(x,z,u,edge,width-.07,4.88,yaw,tile);
        trim(u-width/2+.055,2.58,edge+.024,.13,5.06,.17,'#a28a6e');
        if(tile===1)trim(u,1.03,edge+.06,width-.71,.105,.19,'#b3a28a');
        if(tile===0||tile===2){
          trim(u,4.77,edge+.19,width-.55,.14,.56,'#706d5b');
          for(const a of [-1,1])trim(u+a*(width*.41),.46,edge+.18,.13,.87,.14,'#7d775f');
        }
      }
      trim(0,.16,edge+.018,span,.24,.20,'#9b9381');
      trim(0,5.02,edge+.05,span,.15,.27,'#8e826a');
    }
    b.part(x,5.29,z,23.48,.28,14.48,'#a6a599');
    b.part(x,5.46,z,22.81,.10,13.85,'#6b736a');
    for(const side of [-1,1]){
      b.part(x+side*11.46,5.45,z,.14,.29,14.23,'#858b7e');
      b.part(x,5.45,z+side*7.10,22.97,.25,.14,'#858b7e');
    }
  }
  return {add,finish(){
    if(!positions.length)return;
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);
    b.part(0,0,0,1,1,1,'white',0,{g,m:surface});
  }};
}
