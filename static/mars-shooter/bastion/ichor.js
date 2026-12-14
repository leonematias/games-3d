import * as T from 'three';

// One instanced spray for the whole swarm. Each jet starts as a ribbon,
// stretches along its velocity and breaks up into drops as it falls.
export function ichor({scene,world,camera}){
  const fort=world.colony;
  const limit=2048,up=new T.Vector3(0,1,0),dir=new T.Vector3(),pose=new T.Object3D();
  const mesh=new T.InstancedMesh(new T.SphereGeometry(1,6,4),
    new T.MeshStandardMaterial({roughness:.23,emissive:0x284700}),limit);
  mesh.name='Ichor';mesh.count=0;mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const palette=[0xc2ff28,0x6be214,0x95ff0a,0x47950b].map(c=>new T.Color(c));
  for(let i=0;i<limit;i++)mesh.setColorAt(i,palette[i%4]);
  // Backlit mist fills the gaps between jets during the first quarter second.
  const mist=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({
    map:world.glow,color:0x78ff21,transparent:true,opacity:.32,depthWrite:false
  }),Math.ceil(limit/5));
  mist.count=0;mist.frustumCulled=false;mist.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(mesh,mist);
  const drops=Array.from({length:limit},()=>({p:new T.Vector3(),v:new T.Vector3()}));
  let count=0,cursor=0;
  function burst(e){
    const center=e.aimPoint(),size=e.type==='boss'?2.4:Math.sqrt(e.span/2.65);
    for(let jet=0;jet<Math.round(22*size);jet++){
      const angle=jet*2.4+Math.random()*.28;
      const x=Math.cos(angle),z=Math.sin(angle);
      const lift=(Math.random()*8.4+.4)*size,spread=(Math.random()*7+2)*size;
      for(let j=0;j<9;j++){
        const d=drops[count<limit?count++:cursor++%limit];
        const k=.28+.09*j;
        d.p.copy(center);d.p.x+=x*.23*size;d.p.z+=z*.23*size;
        d.v.set(x*spread*k+Math.random()-.5,lift*k+Math.random()*1.5,z*spread*k+Math.random()-.5);
        d.age=0;d.life=.48+Math.random()*.69;d.radius=size*(.04+Math.random()*.078)*(1.25-k*.6);
      }
    }
  }
  function update(dt){
    for(let i=count-1;i>=0;i--){
      const d=drops[i],{p,v}=d;
      d.age+=dt;v.y-=dt*16;p.addScaledVector(v,dt);
      if(d.age>=d.life||p.y<fort.surface(p.x,p.z)){
        drops[i]=drops[--count];drops[count]=d;continue;
      }
    }
    mist.count=0;
    for(let i=0;i<count;i++){
      const {p,v,age,life,radius}=drops[i],r=radius*Math.min(1,(life-age)*4);
      pose.position.copy(p);pose.quaternion.setFromUnitVectors(up,dir.copy(v).normalize());
      pose.scale.set(r,r*(1+v.length()*.31*Math.exp(-age*5)),r);
      pose.updateMatrix();mesh.setMatrixAt(i,pose.matrix);
      if(i%5===0&&age<.32){
        pose.quaternion.copy(camera.quaternion);pose.scale.setScalar(r*22*(1-age/.32));
        pose.updateMatrix();mist.setMatrixAt(mist.count++,pose.matrix);
      }
    }
    mesh.count=count;
    if(count)mesh.instanceMatrix.needsUpdate=mist.instanceMatrix.needsUpdate=true;
  }
  return {burst,update,clear(){mist.count=mesh.count=count=cursor=0;},get count(){return count;}};
}
