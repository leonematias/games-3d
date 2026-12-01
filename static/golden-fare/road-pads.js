import * as T from 'three';
import {groundHeight} from './curb-support.js';
import {supportShadow} from './contact-shadows.js';

// Draw on the receiving pavement, omitting triangles that straddle a vertical
// face. A diagonal curb cannot be represented by one chassis-aligned plane.
export function makeTirePads(scene, capacity){
  const cells=5, vertices=capacity*4*cells*cells*6;
  const positions=new T.BufferAttribute(new Float32Array(vertices*3),3).setUsage(T.DynamicDrawUsage);
  const uvs=new T.BufferAttribute(new Float32Array(vertices*2),2).setUsage(T.DynamicDrawUsage);
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',positions);geometry.setAttribute('uv',uvs);
  const mesh=new T.Mesh(geometry,supportShadow);mesh.name='Tire contact pads';mesh.frustumCulled=false;mesh.renderOrder=-1;scene.add(mesh);
  const side=cells+1,points=Array.from({length:side*side},()=>new T.Vector3()),indices=[0,1,side,1,side+1,side];
  let count=0;
  return {
    begin(){count=0;},
    add(x,z,yaw){
      const cos=Math.cos(yaw),sin=Math.sin(yaw);
      for(let j=0;j<=cells;j++)for(let i=0;i<=cells;i++){
        const u=i/cells,v=j/cells,dx=(u-.5)*.34,dz=(v-.5)*.45;
        const wx=x+cos*dx-sin*dz,wz=z+sin*dx+cos*dz;
        points[j*side+i].set(wx,groundHeight(wx,wz)+.008,wz);
      }
      for(let j=0;j<cells;j++)for(let i=0;i<cells;i++)for(let t=0;t<6;t+=3){
        const k=j*side+i,a=points[k+indices[t]],b=points[k+indices[t+1]],c=points[k+indices[t+2]];
        if(Math.max(a.y,b.y,c.y)-Math.min(a.y,b.y,c.y)>.042)continue;
        // Use the same upwards winding as the main contact plane.
        for(const n of [t+2,t+1,t]){
          const index=k+indices[n],p=points[index];positions.setXYZ(count,p.x,p.y,p.z);
          uvs.setXY(count++,index%side/cells,1-Math.floor(index/side)/cells);
        }
      }
    },
    end(){
      geometry.setDrawRange(0,count);mesh.visible=count>0;
      if(count){positions.updateRange.count=count*3;uvs.updateRange.count=count*2;positions.needsUpdate=true;uvs.needsUpdate=true;}
    }
  };
}
