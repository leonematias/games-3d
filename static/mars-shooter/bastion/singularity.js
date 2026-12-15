import * as T from 'three';
import {hadesSound} from './hades-sound.js';

const {sin,cos}=Math,{smoothstep}=T.MathUtils;
export function singularity({scene,camera,mix},collapse){
  const audio=hadesSound(mix,collapse);
  const field=new T.Group();field.name='Hades';scene.add(field);field.visible=false;
  const count=680,points=new Float32Array(count*6),colors=new Float32Array(count*6);
  const geometry=new T.BufferGeometry();
  const positions=new T.BufferAttribute(points,3).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position',positions);
  geometry.setAttribute('color',new T.BufferAttribute(colors,3));
  const trails=new T.LineSegments(geometry,new T.LineBasicMaterial({
    vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending
  }));
  const chips=new T.InstancedMesh(new T.DodecahedronGeometry(1,0),
    new T.MeshStandardMaterial({color:0x53455d,roughness:.8}),96);
  chips.frustumCulled=trails.frustumCulled=false;
  field.add(chips,trails);
  const pose=new T.Object3D();
  const seeds=Array.from({length:count},(_,i)=>{
    const tint=i%5===0?[3.4,2.3,4.1]:i%3?[1.36,.38,3.4]:[.42,1.08,2.6];
    colors.set(tint,6*i);
    return {a:i*2.39996,r:1+((i*379)%503)/503,b:sin(i*12.41),k:(i*11%97)/97};
  });
  const effect={field,age:0,watts:0,begin,update,stop,ready:audio.ready};
  function begin(center){
    field.position.copy(center);field.visible=true;
    field.rotation.set(0,camera.rotation.y,0);
    audio.start();update(0);
  }
  function stop(){field.visible=false;effect.watts=0;audio.stop();}
  function update(t){
    const dt=t-collapse,burst=dt>=0;
    effect.age=dt;
    const strength=smoothstep(t,0,.22)*(1-smoothstep(dt,-.23,0));
    effect.watts=burst?760*Math.exp(-dt*6):strength*(96+13*sin(t*21));
    trails.material.opacity=burst?1-smoothstep(dt,.07,.83):strength*.73;
    for(let i=0;i<count;i++){
      const {a,r,b,k}=seeds[i];
      const u=(k+t*(.69+.3*r))%1;
      const angle=a+u*(2.1+u*4.2);
      const radius=burst?(.4+dt*14)*r:(.84+(1-u)**2*6.8*r)*(1-smoothstep(dt,-.27,0));
      const height=burst?b*radius*.64:b*radius*(.13+.32*k);
      const theta=burst?a:angle;
      const x=cos(theta)*radius,y=height+.19*x,z=sin(theta)*radius;
      const j=i*6;
      points[j]=x;points[j+1]=y;points[j+2]=z;
      const tail=burst?1-.24*k:1+.055*k;
      points[j+3]=tail*x+(burst?0:z*.139);
      points[j+4]=tail*y+(burst?0:z*.027);
      points[j+5]=tail*z-(burst?0:x*.139);
      if(i<chips.count){
        pose.position.set(x,y,z);
        pose.rotation.set(a+t*7,b+t*9,a+t*6);
        const size=(.028+k*.073)*(burst?1-smoothstep(dt,.26,.86):strength);
        pose.scale.set(size,size*.62,size*1.54);
        pose.updateMatrix();chips.setMatrixAt(i,pose.matrix);
      }
    }
    positions.needsUpdate=chips.instanceMatrix.needsUpdate=true;
  }
  return effect;
}
