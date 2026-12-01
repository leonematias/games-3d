import * as T from 'three';
import {avenues,streets} from './streets.js';
import {canvasTexture} from './city.js';

// All sign faces share a draw call. Each atlas cell retains the original label
// resolution, with a matching border color in the mipmap gutters.
export function streetLabels(scene,axes=avenues,crossings=streets){
  const width=1600,height=704,labels=new Map();
  const map=canvasTexture(width,height,c=>{
    function label(key,x,y,w,h,margin,bg,fg,text,font){
      c.fillStyle=bg;c.fillRect(x-margin,y-margin,w+2*margin,h+2*margin);
      c.save();c.translate(x,y);c.fillStyle=bg;c.fillRect(0,0,w,h);
      c.strokeStyle=key.startsWith('mast/')?'#c7dfc9':fg;c.lineWidth=key.startsWith('mast/')?2:1;
      c.strokeRect(4,4,w-8,h-8);c.fillStyle=fg;c.textAlign='center';c.textBaseline='middle';c.font=font;
      c.fillText(text,w/2,h===96?52:44,w===512?484:740);c.restore();
      labels.set(key,[x/width,1-(y+h)/height,w/width,h/height]);
    }
    [...axes,...crossings].forEach((name,i)=>label(name,8+800*(i%2),6+96*Math.floor(i/2),768,84,6,
      '#305951','#fff3d9',name.toUpperCase(),'bold 48px Arial'));
    [...axes.slice(1,-1),...crossings.slice(1,-1)].forEach((name,i)=>label('mast/'+name,
      8+528*(i%3),488+112*Math.floor(i/3),512,96,8,'#174d43','#fffbed',
      name.replace(' Street',' St').replace(' Avenue',' Ave').replace(' Drive',' Dr').replace(' Road',' Rd'),'bold 78px Arial'));
  });
  const positions=[],normals=[],uvs=[],indices=[];
  return {
    add(name,x,y,z,w,h,yaw){
      const cs=Math.cos(yaw),sn=Math.sin(yaw),[u,v,du,dv]=labels.get(name),base=positions.length/3;
      for(const [s,t] of [[0,1],[1,1],[0,0],[1,0]]){
        positions.push(x+(s-.5)*w*cs,y+(t-.5)*h,z-(s-.5)*w*sn);
        normals.push(sn,0,cs);uvs.push(u+s*du,v+t*dv);
      }
      indices.push(base,base+2,base+1,base+2,base+3,base+1);
    },
    finish(){
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));g.setIndex(indices);
      const signs=new T.Mesh(g,new T.MeshLambertMaterial({map}));signs.castShadow=true;signs.receiveShadow=true;
      scene.add(signs);
    }
  };
}
