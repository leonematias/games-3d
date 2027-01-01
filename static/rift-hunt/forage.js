import {fadePixels} from './light.js';
import {microstructure} from './microstructure.js';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const v=(...a)=>new T.Vector3(...a);
const palette=[0xffd190,0xadff42,0xff5528,0xffb222,0x78ecff,0xfb5a37];
function plant(type){
  const pieces=[],up=v(0,1,0);
  function part(g,color){
    const c=new T.Color(color),a=[];
    for(let i=0;i<g.attributes.position.count;i++){
      const t=.76+.19*g.attributes.position.getY(i);
      a.push(c.r*t,c.g*t,c.b*t);
    }
    g.setAttribute('color',new T.Float32BufferAttribute(a,3));
    pieces.push(g.index?g.toNonIndexed():g);
  }
  function stem(a,b,r,R,color){
    const delta=b.clone().sub(a);
    const g=new T.CylinderGeometry(R,r,delta.length(),7);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,delta.normalize()));
    part(g.translate(...a.lerp(b,.5).toArray()),color);
  }
  for(let i=0;i<18;i++){
    const t=i*2.4,x=Math.cos(t),z=Math.sin(t),w=type===0?.053:.163;
    const g=new T.PlaneGeometry(1,1,4,12),{position:p,uv}=g.attributes;
    for(let j=0;j<p.count;j++){
      const u=uv.getY(j),r=(uv.getX(j)-.5)*w*Math.sin(u*Math.PI)*2;
      const f=u*(.92-.031*i)+.024*Math.sin(6*u+t);
      p.setXYZ(j,x*f-z*r,u*(1.33+.019*i)-u*u*(1.18-.031*i)-Math.abs(r)*.35,z*f+x*r);
    }
    g.computeVertexNormals();
    part(g,[0x72882c,0x377348,0x3d6926][i%3]);
  }
  for(let i=0;i<8;i++){
    const a=i*2.4,u=Math.cos(a),w=Math.sin(a);
    const x=u*.36,z=w*.36,h=1.22+.27*Math.sin(3.7*i);
    if(type!==5)stem(v(x*.35,-.14,z*.35),v(x,h,z),.024,.009,0x849541);
    if(type===0){
      // Paired spikelets, each with a narrow awn. Progressively bow
      // the rachis near its tip to break up the vertical silhouette.
      const grain=j=>v(x+u*.00036*j*j,h-.207+j*.021,z+w*.00036*j*j);
      stem(grain(0),grain(18),.014,.003,0xa88d46);
      for(let j=0;j<18;j++){
        const turn=2.4*j+i,d=v(.048*Math.sin(turn),.099-.0017*j,.048*Math.cos(turn));
        const center=grain(j).addScaledVector(d,.44);
        const kernel=new T.SphereGeometry(1,5,4).scale(.015,d.length()*.59,.016);
        kernel.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,d.clone().normalize()));
        part(kernel.translate(...center.toArray()),[0xeac277,0xfad99d,0xb8772b][j%3]);
        stem(center.clone(),center.addScaledVector(d,1.4),.003,.0003,0xe5bd73);
      }
    }else if(type===3){
      for(let j=0;j<4;j++){
        const fruit=new T.SphereGeometry(.088,9,7).scale(1,1.37,1);
        part(fruit.translate(x+.082*Math.cos(2*j),h-.084*j,z+.082*Math.sin(2*j)),j%2?0xec6421:palette[type]);
      }
    }else if(type===5){
      // A recurved cane carries staggered thorns and a red flower cluster.
      const bud=v(x*1.22,.89*h,z*1.22);
      const cane=new T.CatmullRomCurve3([v(x*.54,0,z*.54),v(x*1.36,h*.37,z*1.36),
        v(x-z*.22,h*.62,z+x*.22),bud]);
      part(new T.TubeGeometry(cane,15,.021,6),0x67481f);
      for(let j=0;j<15;j++){
        const t=.17+.051*j,base=cane.getPoint(t),a=2.4*j+i;
        const dx=Math.sin(a),dz=Math.cos(a),len=.057+.053*Math.cos(j*6.8)**2;
        const hook=base.clone().add(v(dx*len,-.024,dz*len));
        stem(base.clone(),hook.clone(),.014,.008,0x915327);
        stem(hook.clone(),hook.add(v(.022*dx,.052,.022*dz)),.008,.001,0xd2a36a);
        if(j%3===0){
          const leaf=new T.SphereGeometry(.06,6,4).scale(.48,.1,1.62);
          leaf.rotateX(-.36).rotateY(a).translate(base.x+.088*dx,base.y+.024,base.z+.088*dz);
          part(leaf,j%2?0x758132:0x593325);
        }
      }
      for(let j=0;j<16;j++){
        const a=j*2.4,r=.105-j*.005;
        const petal=new T.SphereGeometry(.04,6,4).scale(.67,.18,1.7);
        petal.rotateX(-.27-j*.062).rotateY(a).translate(bud.x+Math.sin(a)*r,bud.y+j*.007,bud.z+Math.cos(a)*r);
        part(petal,[0xb20e0e,0xe32a12,0x94150a,0xff5121][j%4]);
      }
    }else{
      for(let j=0;j<7;j++){
        const t=j*2.4,length=type===1||type===4?.149:.093;
        const base=v(x,h-.09,z);
        stem(base.clone(),base.add(v(length*Math.sin(t),type===1||type===4?.09:.21,length*Math.cos(t))),.062,.001,j%2?palette[type]:type===1?0x71aa1b:type===4?0x3060ed:0xf63018);
      }
      part(new T.SphereGeometry(.059,9,7).translate(x,h+.034,z),type===1?0x682e79:0xffb227);
    }
  }
  const g=mergeGeometries(pieces);
  const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.59});
  mat.onBeforeCompile=shader=>{
    shader.uniforms.fiber={value:microstructure()};
    shader.vertexShader='varying float coverage;varying vec3 shoot;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nshoot=position;coverage=1.-smoothstep(23.,31.,distance(modelMatrix[3].xz,cameraPosition.xz));');
    shader.fragmentShader='varying float coverage;varying vec3 shoot;uniform sampler2D fiber;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        ${fadePixels}
        #include <color_fragment>
        vec4 pattern=texture2D(fiber,vec2(shoot.x+shoot.z,shoot.y)*1.64);
        float vein=sin(361.*(shoot.x-shoot.z)+.7*pattern.r);
        diffuseColor.rgb*=(.68+.56*pattern.b+.17*vein)*(.56+.61*smoothstep(0.,.94,shoot.y));
        diffuseColor.rgb+=vec3(.023,.018,.003)*pattern.g;
      `);
  };
  return new T.Mesh(g,mat);
}
export function forage(scene,plants,{ground,applyLight}){
  const models=[0,1,2,3,4,5].map(plant);
  for(const model of models)applyLight(model);
  const patches=plants.map(({x,z,type,kind},i)=>{
    const p=models[type??({fruit:3,herb:4,briar:5})[kind]].clone();p.position.set(x,ground(x,z)-.06,z);
    p.rotation.y=i*1.73;scene.add(p);return p;
  });
  return s=>{
    for(let i=0;i<plants.length;i++){
      const p=patches[i],a=plants[i];
      p.visible=Math.hypot(a.x-s.p.x,a.z-s.p.z)<31;
      if(!p.visible)continue;
      p.scale.setScalar(a.ready>s.time?.21:1);
      p.rotation.z=.042*Math.sin(s.time*1.8+i);
      p.rotation.x=.026*Math.sin(s.time*2.18+2*i);
    }
  };
}
