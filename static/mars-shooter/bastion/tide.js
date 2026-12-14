import * as T from 'three';
import {createSwarm} from '../swarm.js';

// Only visible on Finn's reverse angle. Continue the game terrain past the
// simulation boundary, with a lower detail, moving crowd behind the first rank.
export function tide(parent,world,soil){
  const group=new T.Group();
  group.visible=false;parent.add(group);
  const {sin,cos,PI}=Math;
  const height=(x,z)=>5+T.MathUtils.smoothstep(-z,142,191)*
    (3+.036*(-z-153)+4*cos(x*.076+z*.04)+1.7*sin(z*.17)+1.3*cos(x*.18-z*.07));
  const land=new T.PlaneGeometry(660,325,240,148).rotateX(-Math.PI/2).translate(0,0,-305);
  const p=land.attributes.position;
  for(let i=0;i<p.count;i++)p.setY(i,height(p.getX(i),p.getZ(i))-.22);
  land.computeVertexNormals();
  const map=soil.clone();map.repeat.set(34,18);
  group.add(new T.Mesh(land,new T.MeshStandardMaterial({map,color:0x94503d})));
  let seed=2407;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const wave=createSwarm(group,190);
  for(const mesh of group.children){
    if(mesh.isInstancedMesh){mesh.material.metalness=.07;mesh.material.roughness=.78;}
  }
  const lead=Array.from({length:190},(_,j)=>{
    const bug=wave.make(j%6?'small':'medium',j);
    bug.active=true;
    bug.x=(j%22-10.5)*3.7+rand()*1.8;
    bug.z=-127-Math.floor(j/22)*3.25-rand()*2+3*sin(j);
    return bug;
  });
  // One carved carapace and four angled pairs of legs per distant silhouette.
  const shell=new T.IcosahedronGeometry(.71).scale(.84,.65,1.13).translate(0,.64,0);
  const points=[...shell.attributes.position.array];
  for(const sign of [-1,1])for(let j=0;j<4;j++){
    const z=(j-1.5)*.37,knee=[sign*.89,1.02,z*1.38];
    points.push(sign*.18,.72,z-.16,...knee,sign*.28,.42,z+.15,
      ...knee,sign*1.27,0,z*2,sign*.96,.68,z*1.68);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));geometry.computeVertexNormals();
  const clock={value:0};
  const dark=new T.MeshStandardMaterial({color:0x241720,roughness:.94,side:T.DoubleSide});
  dark.onBeforeCompile=s=>{
    s.uniforms.march=clock;
    s.vertexShader='uniform float march;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float gait=sin(march*14.+instanceMatrix[3].x*41.+instanceMatrix[3].z);
      transformed.y+=.08*gait;
      if(position.y<.1)transformed.z+=.28*gait*sign(position.x*position.z);
    `);
  };
  const crowd=new T.InstancedMesh(geometry,dark,12500),dummy=new T.Object3D();
  let count=0;
  for(let row=0;row<123;row++){
    const z=-151-row*1.94;
    for(let j=-79;j<=79&&count<12500;j++){
      const x=j*2.13+rand()*1.1;
      if(Math.abs(x)>-z*.78||cos(x*.092+2*sin(z*.058))+sin(x*.14-z*.06)<-.44)continue;
      const depth=z+rand()*1.83;
      dummy.position.set(x,height(x,depth),depth);dummy.rotation.y=PI+rand()*.6-.3;
      dummy.scale.setScalar(.95+rand()*.61);dummy.updateMatrix();crowd.setMatrixAt(count++,dummy.matrix);
    }
  }
  crowd.count=count;group.add(crowd);
  // Translation is in world space. Moving along a rotated bug's local Z
  // would send it back over the ridge and leave its feet above the ground.
  const matrices=crowd.instanceMatrix.array,depths=new Float32Array(count);
  for(let i=0;i<count;i++)depths[i]=matrices[i*16+14];
  crowd.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const clouds=Array.from({length:56},(_,i)=>{
    const node=new T.Sprite(new T.SpriteMaterial({map:world.glow,color:0xef8952,transparent:true,opacity:.41,depthWrite:false}));
    group.add(node);
    const x=(rand()-.5)*225,z=-135-rand()*134;
    node.position.set(x,height(x,z)+2,z);node.scale.set(34+rand()*32,7+rand()*12,1);
    return node;
  });
  function draw(t){
    group.visible=true;
    const u=t-111;
    clock.value=u;
    for(let i=0;i<count;i++){
      const offset=i*16+12,z=depths[i]+u*(.97+.039*(i%9));
      matrices[offset+1]=height(matrices[offset],z);
      matrices[offset+2]=z;
    }
    crowd.instanceMatrix.needsUpdate=true;
    for(const b of lead){
      const x=b.x+sin(b.index+u*2)*.17,z=b.z+u*1.19;
      b.root.position.set(x,z<-150?height(x,z):world.terrain.heightAt(x,z),z);
      b.root.rotation.y=PI-.09*cos(b.index+u*2);
    }
    wave.draw(lead,t);
    clouds.forEach((c,i)=>c.material.opacity=.32+.11*sin(i+t*1.7));
  }
  return {draw,hide(){group.visible=false;}};
}
