import * as T from 'three';
import {groundHeight} from './curb-support.js';

export const secondFlashDelay=.24;

export function plumeTexture(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d');
  for(let i=0;i<48;i++){
    const angle=i*2.4,reach=35*Math.sqrt(i/48);
    const x=64+reach*Math.cos(angle),y=64+reach*Math.sin(angle),r=13+13*Math.random();
    const glow=ctx.createRadialGradient(x,y,0,x,y,r);
    glow.addColorStop(0,'rgba(255,255,255,.82)');glow.addColorStop(.55,'rgba(255,255,255,.47)');glow.addColorStop(1,'rgba(255,255,255,0)');
    ctx.fillStyle=glow;ctx.fillRect(x-r,y-r,r*2,r*2);
  }
  return new T.CanvasTexture(canvas);
}

// Only the loose shell sections own their geometry. Wheels and hinged doors
// borrow their original meshes so the same cab can return on the next shift.
export function explodeCab(scene,root,paintColor){
  const parts=[],clouds=[],owned=[],texture=plumeTexture();
  const center=root.position.clone(),worldPos=new T.Vector3();
  const group=new T.Group();group.name=paintColor?'Scattered traffic':'Scattered taxi';scene.add(group);
  function launch(mesh,radius){
    const dx=mesh.position.x-center.x,dz=mesh.position.z-center.z;
    const angle=Math.atan2(dz,dx)+(Math.random()-.5)*.6,speed=2+Math.random()*4;
    group.add(mesh);
    parts.push({mesh,radius,vx:Math.cos(angle)*speed,vz:Math.sin(angle)*speed,
      vy:3.5+Math.random()*4,spin:new T.Vector3(Math.random()*5-2.5,Math.random()*4-2,Math.random()*6-3)});
  }
  root.updateMatrixWorld(true);
  root.traverseVisible(o=>{
    if((o.isMesh&&o.name.startsWith('Wheel'))||o.userData.detachableWheel||o.name.endsWith('rear door')){
      const piece=o.clone();o.matrixWorld.decompose(piece.position,piece.quaternion,piece.scale);launch(piece,.32);
    }
  });
  for(const name of ['Paint','Glass']){
    let source;root.traverseVisible(o=>{if(o.name===name)source=o;});
    if(!source)continue;
    const g=source.geometry,p=g.attributes.position;
    const buckets=Array.from({length:6},()=>[]);
    const triangle=[0,0,0],length=Math.min(g.index?.count??p.count,g.drawRange.start+g.drawRange.count);
    for(let i=g.drawRange.start;i<length;i+=3){
      let x=0,z=0;
      for(let j=0;j<3;j++){
        const k=triangle[j]=g.index?g.index.getX(i+j):i+j;
        x+=p.getX(k);z+=p.getZ(k);
      }
      const bucket=buckets[(x<0?0:3)+(z < -1.8?0:z>1.8?2:1)];
      for(const k of triangle){
        worldPos.fromBufferAttribute(p,k).applyMatrix4(source.matrixWorld);
        bucket.push(worldPos.x,worldPos.y,worldPos.z);
      }
    }
    const material=new T.MeshStandardMaterial({color:name==='Paint'?(paintColor??source.material.color):0x627b83,side:T.DoubleSide,metalness:.46,roughness:.37});
    owned.push(material);
    for(const vertices of buckets){
      if(!vertices.length)continue;
      const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      geo.computeVertexNormals();geo.computeBoundingBox();
      const part=new T.Mesh(geo,material);geo.boundingBox.getCenter(part.position);
      geo.translate(-part.position.x,-part.position.y,-part.position.z);
      owned.push(geo);launch(part,.15);
    }
  }
  root.visible=false;
  for(let i=0;i<24;i++){
    const smoke=i>=12,angle=i*2.4,radius=.2+Math.random()*.8;
    const m=new T.SpriteMaterial({map:texture,color:smoke?0x423f3e:0xffcc54,transparent:true,
      depthWrite:false,rotation:Math.random()*6,blending:smoke?T.NormalBlending:T.AdditiveBlending});
    const sprite=new T.Sprite(m);group.add(sprite);owned.push(m);
    sprite.position.set(center.x+radius*Math.cos(angle),center.y+.7+Math.random()*.6,center.z+radius*Math.sin(angle));
    clouds.push({sprite,smoke,dx:Math.cos(angle)*(smoke?.65:1.9),dz:Math.sin(angle)*(smoke?.65:1.9),
      rise:(smoke?1.6:.7)+Math.random(),core:i<3,life:(smoke?2.1:.55)+Math.random()*.35});
  }
  let age=0;
  return {
    step(dt){
      age+=dt;
      for(const p of parts){
        const m=p.mesh;m.position.x+=p.vx*dt;m.position.z+=p.vz*dt;
        p.vy-=12*dt;m.position.y+=p.vy*dt;
        m.rotation.x+=p.spin.x*dt;m.rotation.y+=p.spin.y*dt;m.rotation.z+=p.spin.z*dt;
        const floor=(center.y>1?center.y:0)+groundHeight(m.position.x,m.position.z)+p.radius;
        if(m.position.y<=floor){
          m.position.y=floor;p.vy=Math.abs(p.vy)*.22;
          const drag=Math.exp(-8*dt);p.vx*=drag;p.vz*=drag;p.spin.multiplyScalar(drag);
        }
      }
      for(const {sprite,smoke,dx,dz,rise,life,core} of clouds){
        // Stagger the second flash so both impacts read from behind the taxi.
        const t=Math.min(1,(age-(paintColor ? secondFlashDelay : 0))/life);sprite.visible=t>=0&&t<1;
        if(!sprite.visible)continue;
        sprite.position.x+=dx*dt;sprite.position.z+=dz*dt;sprite.position.y+=rise*dt;
        sprite.scale.setScalar(smoke?1+t*4:1.2+4*Math.sin(t*Math.PI*.68));
        sprite.material.opacity=smoke?.7*Math.min(1,age*6)*(1-t):(core?.82:.46)*(1-t*t);
        if(!smoke)sprite.material.color.setHSL((core?.12:.067)*(1-t),1,(core?.68:.48)-.25*t);
      }
    },
    dispose(){scene.remove(group);texture.dispose();for(const resource of owned)resource.dispose();root.visible=true;}
  };
}
