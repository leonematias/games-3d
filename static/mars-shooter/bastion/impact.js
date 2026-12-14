import * as T from 'three';
import {fireStream} from '../fire-stream.js';
import {looseLeg} from '../swarm.js';

// Effects live in world space, independently of the recirculating enemy pool.
export function impacts(g,status){
  const {world,scene,state,sounds,fx,player}=g;
  const plume=fireStream(scene,true),embers=fireStream(scene,true);
  const chips=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),
    new T.MeshStandardMaterial({color:0x85442d,roughness:.9}),240);
  const limbs=new T.InstancedMesh(looseLeg(),
    new T.MeshStandardMaterial({vertexColors:true,roughness:.42,metalness:.26}),24);
  const glow=new T.PointLight(0xff640e,0,6,1.7);
  const pose=new T.Object3D(),pieces=[],fires=[];
  chips.name='Breach debris';limbs.name='Broken chitin';
  for(const mesh of [chips,limbs]){
    mesh.count=0;mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  }
  scene.add(chips,limbs,glow);
  function erupt(p,scale){
    plume.erupt(p,scale);
    for(let j=0;j<16;j++){
      const a=j*2.4,r=scale*(1+Math.random()*3.4);
      pieces.push({mesh:chips,p:p.clone(),v:new T.Vector3(r*Math.sin(a),scale*(2+Math.random()*4),r*Math.cos(a)),
        size:scale*(.035+.095*Math.random()),age:0,life:1.1});
    }
  }
  function breakLeg(e,point){
    const cap=e.type==='worm'?0:e.type==='reaver'?4:2;
    const close=point.distanceTo(player)<12;
    if(e.lostLegs>=cap||!close&&e.hp>42)return;
    const side=e.lostLegs++%2?1:-1;
    e.setDamage?.(e.lostLegs);
    e.flinch=.29;
    const size=Math.min(2.2,e.span/2.65);
    const offset=new T.Vector3(side*.6,0,-.65).applyQuaternion(e.root.quaternion);
    const p=point.clone().addScaledVector(offset,size);
    const v=offset.multiplyScalar(5).addScaledVector(point.clone().sub(player).normalize(),3);
    v.y=3.3+Math.random()*2;
    pieces.push({mesh:limbs,p,v,size,age:0,life:3.2});
    fx.burst(p,14,'blood');sounds.shellBreak(side*.36);
    if(close)status.slow=Math.max(status.slow,.065);
  }
  function burn(e,dt){
    const size=Math.min(2.7,e.span*.37);
    if(e.hp>0){
      const p=e.aimPoint();
      embers.ignite(p,size,dt);
      light(p,size);
    }else{
      const p=e.root.position.clone();
      p.y=world.colony.surface(p.x,p.z)+.21;
      fires.push({p,size,life:1.12});
    }
  }
  let nearest=Infinity;
  function light(p,size){
    const d=p.distanceToSquared(player);
    if(d>=nearest)return;
    nearest=d;glow.position.copy(p);glow.position.y+=.39;
    glow.intensity=(11+Math.sin(state.time*36)*3)*size;
  }
  function update(dt){
    for(let i=fires.length-1;i>=0;i--){
      const fire=fires[i];fire.life-=dt;
      if(fire.life<=0){fires.splice(i,1);continue;}
      const size=fire.size*fire.life;
      embers.ignite(fire.p,size,dt);light(fire.p,size);
    }
    if(nearest===Infinity)glow.intensity=0;
    nearest=Infinity;plume.update(dt);embers.update(dt);
    limbs.count=chips.count=0;
    for(let i=pieces.length-1;i>=0;i--){
      const bit=pieces[i],{p,v,size,mesh}=bit;
      bit.age+=dt;
      if(bit.age>=bit.life||mesh.count===mesh.instanceMatrix.count){pieces.splice(i,1);continue;}
      v.y-=dt*15;p.addScaledVector(v,dt);
      const leg=mesh===limbs,floor=world.colony.surface(p.x,p.z)+size*(leg?.11:.5);
      if(p.y<floor&&v.y<0){
        p.y=floor;v.multiplyScalar(.54);v.y*=-.56;
        if(v.y<.56)v.set(0,0,0);
      }
      const spin=bit.age*9;
      pose.position.copy(p);pose.rotation.set(v.lengthSq()?spin:Math.PI/2,0,v.lengthSq()?spin*.78:1);
      pose.scale.setScalar(size*Math.min(1,(bit.life-bit.age)*3));pose.updateMatrix();
      mesh.setMatrixAt(mesh.count++,pose.matrix);
    }
    limbs.instanceMatrix.needsUpdate=chips.instanceMatrix.needsUpdate=true;
  }
  function clear(){
    limbs.count=chips.count=glow.intensity=fires.length=pieces.length=0;
    nearest=Infinity;plume.clear();embers.clear();
  }
  return {breakLeg,erupt,burn,update,clear};
}
