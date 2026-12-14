import * as T from 'three';
import {depth,portraits} from '../actors/faces/sculpt.js';
import {rng} from '../actors/faces/surface.js';

// Narrow ribbons with fixed roots. Gravity, lag and wind increase toward
// the tips. Use absolute time to preserve exact poses on backward seeks.
export function groom(actor,role){
  const head=actor.root.getObjectByName('cinematic_portrait');
  const p=portraits[actor.id],random=rng(p.seed);
  const sea=role==='Captain'||role==='Lookout',grey=role==='Captain';
  const geometry=new T.BufferGeometry(),pos=[],col=[],idx=[],moving=[];
  function strand(points,width,color,flow){
    const offset=pos.length/3;
    points.forEach(([x,y,z],j)=>{
      const t=j/(points.length-1),w=width*(1-.94*t);
      for(const s of [-1,1]){
        if(flow)moving.push({k:pos.length/3,x:x+s*w,z,t,phase:y*.13});
        pos.push(x+s*w,y,z+.23*s*w);
        col.push(color.r,color.g,color.b);
      }
      const k=offset+j*2;
      if(j)idx.push(k-2,k-1,k,k-1,k+1,k);
    });
  }
  const color=()=>new T.Color(grey&&random()<.34?0x90857a:p.hair).multiplyScalar(.41+random()*1.63);
  for(const s of [-1,1]){
    for(let j=0;j<48;j++){
      const start=(role==='Pilot'?40:52)+random()*13;
      const x0=50+random()*13,span=(sea?42:27)+random()*30;
      const radius=3+random()*4;
      const points=Array.from({length:11},(_,i)=>{
        const t=i/10,y=start-span*t;
        const x=s*(x0+radius*Math.sin(3*t)+4*t);
        const z=depth(p,x,y)+2+t*3;
        return [x,y,z];
      });
      strand(points,.2+random()*.55,color(),true);
    }
  }
  if(grey){
    for(let j=0;j<3100;j++){
      const x=random()*118-59,y=-94+random()*63;
      const a=Math.abs(x);
      if(a>47+(y+94)*.33||y>-83+a*.79||a<23&&y>-76)continue;
      const z=depth(p,x,y);
      strand([[x,y,z],[x*.978,y-2,z+1],[x*.955,y-3-random()*3,z+1.1]],.35,color(),false);
    }
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(col,3));
  geometry.setIndex(idx);
  geometry.computeVertexNormals();
  const hair=new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:sea ? .43:.62}));
  head.add(hair);
  return t=>{
    const points=geometry.attributes.position;
    for(const {k,x,z,t:u,phase} of moving){
      const wave=u*u*(Math.sin(t*3.8+u*2+phase*.13)+.27*Math.sin(t*8+phase*.61));
      points.setX(k,x+wave*(sea?3.3:.62));
      points.setZ(k,z+wave*.83);
    }
    points.needsUpdate=true;
  };
}
