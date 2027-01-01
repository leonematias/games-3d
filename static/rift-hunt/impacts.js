import {implement,tip} from './implements.js';
import {tools} from './hunter.js';
import * as T from 'three';
import {arrow,flame} from './crossbow.js';

const V=(...p)=>new T.Vector3(...p),up=V(0,1,0);
const crimson=new T.Color(0x650608),bright=new T.Color(0xc21a11);
const gold=new T.Color(0xff9f23),green=new T.Color(0xa5e22f);
const temp=new T.Object3D(),point=V(),world=V(),axis=V();

// Find the nearest patch of animated skin along the incoming line. Preserve
// the bind coordinate for the shader and a bone anchor for the broken shaft.
function contact(rig,r,b,ground){
  const dx=Math.sin(b.yaw),dz=-Math.cos(b.yaw);
  const scar=rig.wounds[rig.cursor++%rig.wounds.length];
  let bone;
  if(b.strike){
    world.copy(b.strike.world);
    scar.copy(b.strike.bind);
    bone=rig.hide[0].skeleton.bones[b.strike.bone];
  }else{
    const height=ground(r.x,r.z)+3.42+.32*Math.sin(b.id*7.8);
    const offset=.28*Math.cos(b.id*1.9);
    let best=Infinity,vertex,part;
    rig.model.updateMatrixWorld(true);
    for(const mesh of rig.hide){
      const pos=mesh.geometry.attributes.position;
      for(let i=0;i<pos.count;i+=5){
        mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld);
        const x=point.x-b.x,z=point.z-b.z;
        const side=x*dz-z*dx-offset;
        const score=side*side+(point.y-height)**2+.195*(x*dx+z*dz);
        if(score<best){best=score;vertex=i;part=mesh;world.copy(point);}
      }
    }
    const attrs=part.geometry.attributes;
    scar.fromBufferAttribute(attrs.position,vertex);
    bone=part.skeleton.bones[attrs.skinIndex.getX(vertex)];
  }
  rig.skin.userData.bruise.set(scar.x,scar.y,scar.z,0);
  // Recoil in the local plane of the struck joint. The impulse reverses
  // slightly before settling. Restore after draw so the mixer never drifts.
  const lever=world.clone().sub(bone.getWorldPosition(V()));
  const axis=lever.cross(V(dx,0,dz)).normalize().applyQuaternion(bone.getWorldQuaternion(new T.Quaternion()).invert());
  rig.impact={bone,axis,age:0,rest:new T.Quaternion(),weight:b.heavy?1.6:1};
  return bone;
}

export function impacts(scene,rigs,{ground,land,reactions,barkHit}){
  for(const rig of rigs){
    rig.embers=flame();rig.embers.scale.setScalar(6.8);
    scene.add(rig.embers);
    rig.hide=[];
    rig.model.traverse(m=>{if(m.isSkinnedMesh&&m.visible&&m.material===rig.skin)rig.hide.push(m);});
  }
  const events=[],flying=[];
  const models={axe:implement('axe'),spear:implement('spear')};
  const items=new Map();
  function item(b){
    if(!items.has(b.id)){
      const m=models[b.tool].clone();
      scene.add(m);
      items.set(b.id,{m,local:V(),q:new T.Quaternion()});
    }
    return items.get(b.id);
  }
  function release(id){
    scene.remove(items.get(id).m);items.delete(id);
  }
  for(let i=0;i<2;i++)flying.push([0,1,2].map(type=>{
    const a=arrow(type);
    // The hand materials have a camera-space light transform. World bolts use
    // the scene's native sun and sky, independent of the camera transform.
    a.traverse(m=>{if(m.material?.isMeshStandardMaterial)m.material=m.material.clone();});
    scene.add(a);a.visible=false;return a;
  }));
  const stains=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),
    new T.MeshPhongMaterial({specular:0x611c12,shininess:26}),384);
  stains.frustumCulled=false;stains.instanceMatrix.setUsage(T.DynamicDrawUsage);
  stains.setColorAt(0,crimson);stains.count=0;scene.add(stains);
  const drops=Array.from({length:384},()=>({pos:V(),vel:V(),life:0,tint:new T.Color()}));
  const sticks=Array.from({length:18},()=>{
    const m=new T.Mesh(new T.CylinderGeometry(.012,.017,.56,6).translate(0,.27,0),
      new T.MeshStandardMaterial({color:0x885027}));
    const tail=new T.Mesh(new T.ConeGeometry(.045,.14,4),new T.MeshStandardMaterial({color:0xc9a272}));
    tail.position.y=.48;m.add(tail);scene.add(m);m.visible=false;
    return {m,local:V(),q:new T.Quaternion(),tail};
  });
  const vanes=[0xe9c38b,0x9ada4d,0xff6825].map(c=>new T.Color(c));
  function stick(b){
    // A miss can arrive after a closer second hit. Reuse a slot only
    // after its matching pickup has left the simulation.
    const shaft=sticks.find(a=>!a.id)||sticks.reduce((a,c)=>c.age>a.age?c:a);
    shaft.tail.material.color.copy(vanes[b.type]);
    for(const rig of rigs)if(rig.burning===shaft)rig.burning=null;
    shaft.id=b.id;shaft.age=0;shaft.bone=null;shaft.bounce=null;
    return shaft;
  }
  function miss(b,t){
    const floor=ground(b.x,b.z);
    const water=land&&floor<.011&&Math.abs(b.x-land.river(b.z))<5.4;
    const y=b.precise?b.y:ground(b.fromX,b.fromZ)+1.52-.00063*b.travel*b.travel;
    const bark=b.cover&&y>floor+.13&&barkHit(b,y);
    const hit=bark||V(b.x,water?.022:floor+.009,b.z);
    const shaft=stick(b);
    shaft.local.copy(hit);
    shaft.q.setFromUnitVectors(up,axis.set(-Math.sin(b.yaw),bark?.09:.55,Math.cos(b.yaw)).normalize());
    return reactions.miss(hit,b.yaw,t,!!bark);
  }
  function restore(){
    for(const {impact} of rigs)if(impact)impact.bone.quaternion.copy(impact.rest);
  }
  const streaks=flying.map(()=>{
    const mesh=new T.Mesh(new T.CylinderGeometry(.006,.025,1,5),
      new T.MeshBasicMaterial({transparent:true,opacity:.48,depthWrite:false}));
    scene.add(mesh);return mesh;
  });
  // A short translucent spray fills the space between the larger drops.
  // Feather the edges with small speckles so it dissipates without a hard rim.
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=96;
  const ctx=canvas.getContext('2d');
  for(let i=0;i<1150;i++){
    const a=i*2.4,r=Math.random()**.72*44;
    ctx.fillStyle='rgba(255,255,255,'+(.38*(1-r/45))+')';
    ctx.beginPath();ctx.arc(48+Math.sin(a)*r,48+Math.cos(a)*r,.36+Math.random()**2*3,0,6.284);ctx.fill();
  }
  const sprayMap=new T.CanvasTexture(canvas);
  const mist=Array.from({length:6},()=>{
    const sprite=new T.Sprite(new T.SpriteMaterial({map:sprayMap,color:0x780709,depthWrite:false}));
    sprite.visible=false;scene.add(sprite);
    return {sprite,age:1,velocity:V()};
  });
  let cursor=0,stuck=0;
  function spray(r,b){
    if(b.strike?.zone==='skull'){
      const shaft=stick(b);
      shaft.local.copy(b.strike.world);
      shaft.q.setFromUnitVectors(up,axis.set(-Math.sin(b.yaw),-.25,Math.cos(b.yaw)).normalize());
      shaft.bounce=V(-Math.sin(b.yaw)*4+2*Math.cos(b.yaw),2,Math.cos(b.yaw)*4+2*Math.sin(b.yaw));
      return;
    }
    const rig=r.kind?null:rigs[r.id],bone=rig&&contact(rig,r,b,ground);
    if(!rig)world.set(r.x,ground(r.x,r.z)+r.height+r.hop,r.z);
    const dx=-Math.sin(b.yaw),dz=Math.cos(b.yaw);
    const cloud=mist[stuck%mist.length];
    cloud.sprite.position.copy(world);
    cloud.velocity.set(dx*2.3,.75,dz*2.3);
    cloud.age=0;cloud.sprite.material.rotation=stuck*2.4;
    stuck++;
    if(rig&&b.tool!=='knife'){
      const shaft=b.tool?item(b):stick(b);
      if(b.type===2)rig.burning=shaft;
      const {local,q}=shaft;
      shaft.bone=bone;local.copy(world);
      if(b.tool){
        q.setFromEuler(new T.Euler(b.tool==='axe'?.45:-1.38,-b.yaw+(b.tool==='axe'?-1.57:0),0,'YXZ'));
        local.sub(axis.set(b.tool==='axe'?-.136:0,tip[b.tool]-.046,0).applyQuaternion(q));
      }else q.setFromUnitVectors(up,axis.set(dx,b.precise?-Math.tan(b.pitch):.15+Math.random()*.32,dz).normalize());
      bone.worldToLocal(local);
      q.premultiply(bone.getWorldQuaternion(new T.Quaternion()).invert());
    }
    for(let i=0;i<(b.heavy?66:42);i++){
      const d=drops[cursor++%drops.length],angle=Math.random()*Math.PI*2;
      const spread=.38+Math.random()*2.9,back=(i%4?1:-1)*(1.2+Math.random()*4.7);
      d.pos.copy(world);
      d.vel.set(dx*back+Math.cos(angle)*spread,Math.random()*5.6-1.9,dz*back+Math.sin(angle)*spread);
      d.size=.009+Math.random()**2*.046;
      d.tint.copy(crimson).lerp(bright,Math.random()**3);
      d.life=.35+Math.random()*.88;
      if(b.type&&i<10){
        d.tint.copy(b.type===2?gold:green);d.vel.y+=3;d.life=.42;d.size=.028;
      }
      d.settled=false;
    }
  }
  function update(s,t,dt){
    for(const [r,b] of events)spray(r,b);
    events.length=0;
    for(const rig of rigs){
      const j=rig.impact;
      if(!j)continue;
      j.age+=dt;
      const recoil=Math.sin(23*j.age)*Math.exp(-10*j.age)*j.weight;
      rig.skin.userData.bruise.w=.069*recoil;
      if(j.age>.32){rig.impact=null;rig.skin.userData.bruise.w=0;continue;}
      j.rest.copy(j.bone.quaternion);
      j.bone.rotateOnAxis(j.axis,.142*recoil);
      j.bone.updateMatrixWorld(true);
    }
    for(const mesh of streaks)mesh.visible=false;
    for(const set of flying)for(const a of set)a.visible=false;
    for(const id of items.keys()){
      if(!s.hunter.drops.some(a=>a.id===id)&&!s.bolts.some(b=>b.tool&&b.id===id))release(id);
    }
    for(const a of s.hunter.drops){
      const {m,bone,local,q}=item(a);
      if(bone){
        m.position.copy(local).applyMatrix4(bone.matrixWorld);
        bone.getWorldQuaternion(m.quaternion).multiply(q);
      }else{
        m.rotation.set(a.tool==='axe'?.32:-.69,-a.yaw,.28,'YXZ');
        m.position.set(a.x,ground(a.x,a.z)+(a.tool==='axe'?.13:.63),a.z);
      }
      m.visible=Math.hypot(m.position.x-s.p.x,m.position.z-s.p.z)<37;
    }
    for(const [i,b] of s.bolts.entries()){
      const aim=b.aim||s.rex;
      const depth=aim?Math.hypot(aim.x-b.fromX,aim.z-b.fromZ):49;
      const rise=b.aim?aim.height+aim.hop-1.48:1.83;
      if(b.tool){
        if(b.tool==='knife')continue;
        const {m}=item(b);
        const range=tools[b.tool].range;
        const d=Math.min(range,depth);
        const f=Math.min(1,b.travel/Math.max(3,d));
        const height=1.48+rise*f+1.08*Math.sin(Math.PI*f);
        const end=T.MathUtils.smoothstep(b.travel,Math.min(range*.72,d),range);
        m.position.set(b.x,ground(b.x,b.z)+height*(1-end)+.48*end,b.z);
        m.rotation.set(b.tool==='axe'?-b.travel*.95:-1.31-.55*f,-b.yaw,0,'YXZ');
        continue;
      }
      const a=flying[i]?.[b.type];if(!a)continue;
      if(b.travel<2.45)continue;
      a.visible=true;
      const d=depth;
      const f=Math.min(1,b.travel/Math.max(4,d));
      // Ease out from the offset rail into the sight line. Unassisted
      // misses fall towards the trail instead of climbing to rex height.
      const target=b.aim||aim&&aim.visible&&Math.abs(Math.sin(b.yaw)*(aim.z-b.fromZ)+Math.cos(b.yaw)*(aim.x-b.fromX))<3.3;
      const offset=Math.exp(-.32*(b.travel-2.45)),y0=ground(b.fromX,b.fromZ)+1.52;
      const slope=b.precise?Math.tan(b.pitch):target?(rise+ground(aim.x,aim.z)-ground(b.fromX,b.fromZ))/Math.max(4,d):-.00063*b.travel;
      const height=target?slope*d*f+.18*Math.sin(Math.PI*f):slope*b.travel;
      a.position.set(b.x+.12*Math.cos(b.yaw)*offset,y0+height-.16*offset,b.z+.12*Math.sin(b.yaw)*offset);
      if(b.precise)a.position.set(b.x,b.y-.05*offset,b.z);
      a.rotation.set(Math.atan(slope),-b.yaw,0,'YXZ');a.scale.setScalar(1.32);
      const streak=streaks[i];
      streak.visible=true;
      streak.material.color.copy(vanes[b.type]);
      streak.quaternion.setFromUnitVectors(up,axis.set(-Math.sin(b.yaw),-slope,Math.cos(b.yaw)).normalize());
      streak.position.copy(a.position).addScaledVector(axis,.52);
      streak.scale.y=1.12;
      if(!b.brushed&&b.travel>3&&land&&land.gap(b.x,b.z)<1.5){
        b.brushed=true;reactions.browse(b.x,a.position.y,b.z,t);
      }
      if(a.userData.flame)a.userData.flame.material.uniforms.clock.value=t;
    }
    for(const shaft of sticks){
      const {bone,m}=shaft;
      if(shaft.id&&shaft.bounce){
        shaft.age+=dt;
        m.visible=shaft.age<1;
        if(!m.visible){shaft.id=0;continue;}
        m.position.copy(shaft.local).addScaledVector(shaft.bounce,shaft.age);
        m.position.y-=7*shaft.age**2;
        m.quaternion.copy(shaft.q);m.rotateX(11*shaft.age);
        continue;
      }
      if(!shaft.id||!s.arrowsDown.some(a=>a.id===shaft.id)){shaft.id=0;m.visible=false;continue;}
      m.position.copy(shaft.local);m.quaternion.copy(shaft.q);
      if(bone){
        m.position.applyMatrix4(bone.matrixWorld);
        bone.getWorldQuaternion(m.quaternion).multiply(shaft.q);
      }
      // Pivot at the entry wound. The first centimetres drive into the
      // hide before the free end rings down.
      const age=shaft.age;
      shaft.age+=dt;
      const ring=Math.exp(-9*age);
      m.rotateX(.21*ring*Math.sin(87*age));m.rotateZ(.11*ring*Math.cos(63*age));
      m.translateY(.12*ring-.044);
      m.visible=Math.hypot(s.p.x-m.position.x,s.p.z-m.position.z)<35;
    }
    for(const r of s.herd){
      const {burning,embers}=rigs[r.id];
      embers.visible=!!(burning&&burning.m.visible&&r.burn>0&&r.hp);
      if(embers.visible){
        embers.material.uniforms.clock.value=t;
        embers.position.copy(burning.m.position);
        embers.position.y+=.36;
        embers.scale.setScalar(6.8*Math.min(1,r.burn*2.6));
      }
    }
    for(const cloud of mist){
      const {sprite,velocity}=cloud;
      const t=(cloud.age+=dt)/.43;
      sprite.visible=t<1;
      if(!sprite.visible)continue;
      sprite.position.addScaledVector(velocity,dt);
      sprite.scale.setScalar(.54+1.96*Math.sqrt(t));
      sprite.material.opacity=.76*(1-t)**2;
    }
    stains.count=0;
    for(const d of drops){
      if(d.life<=0)continue;
      d.life-=dt;
      if(!d.settled){
        d.pos.addScaledVector(d.vel,dt);d.vel.y-=13*dt;
        const y=ground(d.pos.x,d.pos.z);
        if(d.pos.y<=y+.015){
          d.pos.y=y+.015;d.settled=true;d.life=3.4;d.vel.set(0,1,0);
        }
      }
      temp.position.copy(d.pos);
      temp.quaternion.setFromUnitVectors(up,axis.copy(d.vel).normalize());
      if(d.settled)temp.scale.set(1.62,.15,1.3);
      else temp.scale.set(.72,1.05+.18*d.vel.length(),.72);
      const near=T.MathUtils.smoothstep(Math.hypot(s.p.x-d.pos.x,s.p.z-d.pos.z),1.9,5.4);
      temp.scale.multiplyScalar(d.size*near*T.MathUtils.smoothstep(d.life,0,.19));temp.updateMatrix();
      stains.setColorAt(stains.count,d.tint);stains.setMatrixAt(stains.count++,temp.matrix);
    }
    if(stains.count)stains.instanceMatrix.needsUpdate=stains.instanceColor.needsUpdate=true;
  }
  function reset(){
    for(const id of items.keys())release(id);
    events.length=0;
    for(const cloud of mist)cloud.age=1;
    for(const rig of rigs){
      rig.cursor=0;rig.impact=null;rig.skin.userData.bruise.w=0;rig.burning=null;rig.embers.visible=false;for(const w of rig.wounds)w.set(30,30,30);
    }
    for(const d of drops)d.life=0;
    for(const a of sticks){a.m.visible=false;a.bone=null;a.id=0;}
  }
  reset();
  // Submit each pooled effect once to the actual world target behind the
  // loading screen. This pays shader linking and texture upload before play.
  function prime(camera,draw){
    const samples=[...flying[0],sticks[0].m,mist[0].sprite,streaks[0]];
    const point=camera.getWorldDirection(V()).multiplyScalar(4).add(camera.position);
    for(const mesh of samples){mesh.position.copy(point);mesh.visible=true;}
    stains.count=1;stains.setMatrixAt(0,new T.Matrix4().makeTranslation(point.x,point.y,point.z));
    draw();
    stains.count=0;
    for(const mesh of samples)mesh.visible=false;
  }
  return {prime,update,restore,miss,reset,hit:(r,b)=>events.push([r,b])};
}
