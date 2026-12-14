import * as THREE from 'three';

export function createBlastEffects(scene,terrain,glowMap){
  const blasts=[],embers=[];
  // Soft overlapping lobes give smoke and flame irregular, volumetric silhouettes.
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const context=canvas.getContext('2d');
  for(let i=0;i<28;i++){
    const a=i*2.4,r=10+(i%5)*5,x=64+Math.cos(a)*r,y=64+Math.sin(a)*r;
    const gradient=context.createRadialGradient(x,y,2,x,y,28);
    gradient.addColorStop(0,'rgba(255,255,255,.48)');gradient.addColorStop(.55,'rgba(255,255,255,.3)');gradient.addColorStop(1,'rgba(255,255,255,0)');
    context.fillStyle=gradient;context.fillRect(0,0,128,128);
  }
  const cloud=new THREE.CanvasTexture(canvas);
  const emberGeometry=new THREE.BoxGeometry(.035,.035,.15),emberMaterial=new THREE.MeshBasicMaterial({color:0xffbf51});
  const sparks=new THREE.InstancedMesh(emberGeometry,emberMaterial,250);
  sparks.frustumCulled=false;sparks.count=0;scene.add(sparks);
  const glowMaterial=new THREE.SpriteMaterial({map:glowMap || cloud,color:0xffc168,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false});
  const fireMaterial=new THREE.SpriteMaterial({map:cloud,color:0xff6a18,transparent:true,opacity:.9,blending:THREE.AdditiveBlending,depthWrite:false});
  const cooling=new THREE.Color(0xc32209);
  const smokeMaterial=new THREE.SpriteMaterial({map:cloud,color:0x393632,transparent:true,opacity:0,depthWrite:false});
  const ringMaterial=new THREE.MeshBasicMaterial({color:0xffd391,transparent:true,opacity:.7,side:THREE.DoubleSide,depthWrite:false});
  // Permanent light slots: explosions change uniforms, never the shader light count.
  const blastLights=Array.from({length:2},()=>{const light=new THREE.PointLight(0xff9c32,0,24,1.5);scene.add(light);return light;});
  const warmup=new THREE.Group();warmup.add(new THREE.Mesh(emberGeometry,emberMaterial),new THREE.Sprite(glowMaterial),new THREE.Sprite(fireMaterial),new THREE.Sprite(smokeMaterial),new THREE.Mesh(new THREE.RingGeometry(.92,1,48),ringMaterial));
  function burst(position,size=1){
    const root=new THREE.Group();root.position.copy(position);root.scale.setScalar(size);scene.add(root);
    const fire=new THREE.Group();root.add(fire);
    for(let i=0;i<(size>1?15:8);i++){
      const puff=new THREE.Sprite(fireMaterial.clone());
      puff.material.color.setHex(i%3===0?0xffd076:0xff6a18);const a=i*2.4;puff.position.set(Math.cos(a)*.55,Math.sin(a)*.4+.25,Math.sin(a)*.55);
      if(i>=8){
        const r=.88+(i%3)*.21;
        puff.position.set(Math.cos(a)*r,.38+(i%4)*.29,Math.sin(a)*r);
        puff.material.color.setHex(i%2?0xff4214:0xffb139);
      }
      puff.scale.setScalar(1.5);puff.material.rotation=a;fire.add(puff);
    }
    const flash=new THREE.Sprite(glowMaterial.clone());flash.material.color.setHex(0xffe1a2);root.add(flash);
    const ring=new THREE.Mesh(new THREE.RingGeometry(.92,1,48),ringMaterial.clone());ring.rotation.x=-Math.PI/2;ring.position.y=.15;root.add(ring);

    const smoke=[];
    for(let i=0;i<10;i++){
      const puff=new THREE.Sprite(smokeMaterial.clone());
      puff.material.color.setHex(i%2?0x61574b:0x393632);const a=i*2.4,r=.4+Math.random()*1.3;puff.position.set(Math.cos(a)*r,Math.random()*.8,Math.sin(a)*r);root.add(puff);smoke.push(puff);
    }
    blasts.push({root,fire,flash,ring,smoke,size,age:0});
    if(blasts.length>8)removeBlast(blasts.shift());
    for(let i=0;i<55*size;i++){
      const mesh=new THREE.Object3D();mesh.position.copy(position);
      mesh.scale.set(size,size,size>1?size*(2+Math.random()*4):1);
      const velocity=new THREE.Vector3(Math.random()-.5,Math.random()*.8+.2,Math.random()-.5).normalize().multiplyScalar((5+Math.random()*13)*Math.sqrt(size));
      if(size>1)mesh.lookAt(position.clone().add(velocity));
      embers.push({mesh,velocity,ttl:.5+Math.random()*.8});
    }
    if(embers.length>250)embers.splice(0,embers.length-250);
  }
  function removeBlast(b){scene.remove(b.root);for(const part of [...b.fire.children,b.flash,b.ring,...b.smoke])part.material.dispose();b.ring.geometry.dispose();}
  function update(dt){
    for(let i=blasts.length-1;i>=0;i--){
      const b=blasts[i],t=(b.age+=dt)/Math.sqrt(b.size);
      // Fast initial expansion followed by a rising, cooling column.
      const large=b.size>1;
      b.fire.scale.setScalar(large?.56+2.17*(1-Math.exp(-t*11)):.35+Math.min(t,.5)*6);
      b.fire.position.y=large?t*2.2:0;
      b.fire.children.forEach((p,j)=>{
        p.material.opacity=Math.max(0,1-t*(large?1.37+j%5*.11:1.8+j*.12));
        if(large)p.material.color.lerp(cooling,Math.min(1,dt*4));
      });
      b.fire.rotation.y+=dt;
      b.flash.scale.setScalar(3+Math.min(t,.3)*28);b.flash.material.opacity=Math.max(0,1-t*3);
      b.ring.scale.setScalar(.4+(large?7*(1-Math.exp(-t*5)):t*13));b.ring.material.opacity=Math.max(0,.75-t);
      b.smoke.forEach((p,j)=>{p.position.y+=dt*(.7+j*.08);p.scale.setScalar(1.2+t*(2.5+j*.1));p.material.opacity=Math.min(.7,Math.max(0,t-.1)*3)*Math.max(0,1-t/2.7);});
      if(t>2.7){removeBlast(b);blasts.splice(i,1);}
    }
    const lit=blasts.filter(b=>b.age<1/2.8).sort((a,b)=>a.age-b.age);
    blastLights.forEach((light,i)=>{const b=lit[i];light.intensity=b?45*b.size**3*(1-b.age*2.8):0;if(b)light.position.copy(b.root.position);});
    sparks.count=0;
    for(let i=embers.length-1;i>=0;i--){
      const p=embers[i],m=p.mesh;
      p.ttl-=dt;p.velocity.y-=7*dt;m.position.addScaledVector(p.velocity,dt);
      if(p.ttl<=0||m.position.y<=terrain.heightAt(m.position.x,m.position.z)){embers.splice(i,1);continue;}
      if(m.scale.z>1)m.scale.z=Math.max(1,m.scale.z*Math.exp(-dt*3));
      else m.rotation.x+=dt*8;
      m.updateMatrix();sparks.setMatrixAt(sparks.count++,m.matrix);
    }
    if(sparks.count)sparks.instanceMatrix.needsUpdate=true;
  }
  return {burst,update,blasts,warmup};
}
