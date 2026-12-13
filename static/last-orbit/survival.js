import * as T from 'three';
import {collide} from './collision.js';

// Both sides can punch through the same barrier. Every moving part has
// one collider, shared by suit sweeps, line of sight and the Reaver.
export function emergencyCover(kit,ceiling=0){
  const cargo=ceiling>0;
  const {scene,solid,assembly,black,dark,orange,gold,steel,bright}=kit;
  const x=cargo?0:6.5,z=cargo?-22:-32,depth=cargo?2.8:.8;
  const frame=new T.Group(),door=new T.Group(),lamp=new T.Group();
  scene.add(frame);frame.add(door,lamp);
  const body=assembly(frame),skin=assembly(door),fixture=assembly(lamp);
  const parts=[];
  function part(dx,y,w,h,group,m){
    group.box(dx,y,0,w,h,depth,m);
    const b=solid(x+dx,y,z,w,h,depth,null,'bulkhead');
    b.carrier=frame;parts.push({b,base:y-h/2,h});return b;
  }
  const panel=part(0,1.8,3,3.6,skin,orange);
  const bulb=part(0,3.94,3,.68,fixture,dark);
  const light=new T.PointLight(0xff6731,25,7);
  const lit=bright(0xffcf7d),hot=bright(0xff542b);
  lamp.add(light);light.position.set(0,3.8,depth/2+.5);
  const signs=[];
  for(const s of [-1,1]){
    part(s*2,2.14,1,4.28,body,steel);
    const face=s*(depth/2+.012);
    skin.box(0,1.8,face,2.5,3.16,.03,dark);
    for(let i=0;i<10;i++)skin.box(0,.45+i*.3,face+s*.03,2.34,.25,.04,steel);
    for(const d of [-1,1]){
      body.box(d*2,2.14,face,.66,4.28,.05,black);
      for(let i=0;i<8;i++)body.box(d*2,.29+i*.52,face+s*.04,.66,.22,.045,gold,d*.42);
      skin.box(d*1.39,1.8,face+s*.04,.09,3.48,.05,hot);
      fixture.box(d*.66,3.95,face,.99,.19,.04,lit);
    }
    skin.box(0,1.83,face+s*.075,2.62,1,.04,black);
    for(const text of cargo?['DROP','BREACH']:['BREACH']){
      const sign=kit.label(text,0,1.84,face+s*.109,2.23,.62,s<0?Math.PI:0,'#ffc561');
      door.add(sign);signs.push({sign,text});
    }
  }
  body.finish();skin.finish();fixture.finish();
  const cables=[];
  if(cargo)for(const dx of [-2,2]){
    const cable=new T.Mesh(kit.cube,gold);
    scene.add(cable);cable.position.set(dx,0,z);cables.push(cable);
    cable.bounds=solid(dx,ceiling/2,z,.1,ceiling,.1,null,'bulkhead');
  }
  // Split the shutter into loose slats. Only the frame and intact panel
  // obstruct travel. Small fragments collide with the same nearby surfaces.
  const pieces=Array.from({length:20},(_,i)=>{
    const mesh=new T.Mesh(kit.cube,i%5?steel:orange);
    mesh.scale.set(.64,.2,.045);scene.add(mesh);
    return {mesh,v:new T.Vector3()};
  });
  let released,height,hp,scatter=0;
  const target=new T.Vector3();
  function place(y){
    height=y;frame.position.set(x,y,z);target.set(x,y+1.84,z);
    for(const {b,base,h} of parts){b.min.y=base+y;b.max.y=b.min.y+h;}
    for(const cable of cables){
      cable.visible=!released;cable.bounds.disabled=released;
      cable.position.y=(ceiling+y+4.28)/2;cable.scale.set(.1,ceiling-y-4.28,.1);
      cable.bounds.min.y=y+4.28;
    }
    for(const {sign,text} of signs)sign.visible=(text==='DROP')!==released;
  }
  function reset(saved){
    scatter=0;
    for(const {mesh} of pieces)mesh.visible=false;
    released=!cargo||!!saved?.released;hp=saved?.hp??6;
    bulb.disabled=!!saved?.dark;lamp.visible=!bulb.disabled;
    panel.disabled=hp<=0;door.visible=!panel.disabled;
    hot.color.setHex(hp<=3?0xfff4c9:0xff542b);
    place(saved?.height??(cargo?7.86:0));
  }
  reset();
  function strike(b,tear=false){
    if(b===bulb){lamp.visible=false;bulb.disabled=true;return 'Lights out';}
    if(b!==panel||panel.disabled)return;
    if(!released){
      released=true;place(height);
      if(!tear)return 'Load released';
    }
    hp=tear?0:hp-1;
    if(hp<=3)hot.color.setHex(0xfff4c9);
    if(!hp){
      panel.disabled=true;door.visible=false;scatter=2;
      pieces.forEach(({mesh,v},i)=>{
        const side=i%2?1:-1,face=i%4<2?1:-1;
        mesh.visible=true;
        mesh.position.set(x+side*.64,height+.45+Math.floor(i/2)*.3,z+face*(depth/2+.09));
        mesh.rotation.set(0,0,0);
        v.set(side*(1+.55*Math.cos(i)),.7+Math.sin(i*31),face*(1.4+i%5*.34));
      });
      return 'Passage open';
    }
  }
  function update(dt,player,enemy){
    const eye=player.p;
    if(scatter>0){
      scatter-=dt;
      for(const {mesh,v} of pieces){
        if(!player.inBay||player.restored)v.y-=dt*12;
        collide(mesh.position,v,dt,kit.solids,.12);
        mesh.visible=scatter>0&&mesh.position.distanceToSquared(eye)>.36;
        mesh.rotation.x+=v.z*dt;mesh.rotation.y+=v.x*dt;
      }
    }
    if(!released||height<=0)return false;
    // Powered release works in vacuum. Pause the winch over an occupied lane.
    const next=Math.max(0,height-6*dt);
    const below=(p,r)=>p&&Math.abs(p.x-x)<2.5+r&&Math.abs(p.z-z)<depth/2+r&&
      p.y<height&&p.y+r>=next;
    if(below(eye,1.72)||below(enemy,1.08))return false;
    place(next);return !height;
  }
  return {panel,bulb,target,reset,strike,update,get lowering(){return released&&height>0;},get suspended(){return !released;},
    save:()=>({released,height,hp,dark:bulb.disabled})};
}

// Recessed return grilles are flush with the hull. Positions used for
// navigation are one body radius in front of each mouth.
export function ducts(kit,medical){
  const points=[];
  const width=medical?11:16;
  for(const side of [-1,1]){
    const slots=medical?[[9,-7],[9,-15],[9,-23],[8,-35],[8,-43]]:
      [[7,-7.5],[23,-12.5],[23,-22.5],[23,-32.5],[23,-42.5],[6,-52.5]];
    if(!medical&&side<0)slots.push([6,-17.5],[6,-32.5]);
    for(const [y,z] of slots){
      const x=side*(width-.14);
      kit.box(x,y,z,.1,2.6,3.3,kit.black);
      for(const s of [-1,1]){
        kit.box(x-side*.07,y+s*1.3,z,.13,.13,3.4,kit.steel);
        kit.box(x-side*.07,y,z+s*1.62,.13,2.68,.12,kit.steel);
        kit.box(x-side*.14,y+s*1.3,z,.04,.06,.8,kit.amber);
      }
      for(let i=-4;i<=4;i++)kit.box(x-side*.07,y+i*.25,z,.09,.08,3.16,kit.dark);
      points.push(new T.Vector3(side*(width-1.15),y,z));
    }
  }
  return points;
}
