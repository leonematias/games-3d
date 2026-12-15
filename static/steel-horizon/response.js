import * as T from 'three';
import {parkedTruck} from './field.js';
import {V,place,texture,ring,shadow,clamp} from './art.js';
import {land,pickup} from './valley.js';
import {buildHelicopter} from './helicopter.js';
import {orient} from './projectiles.js';

const {sin,cos,PI}=Math,smooth=T.MathUtils.smoothstep;
export const arrival=23,departure=13,zoneRadius=7,warningTime=2.25;
export const yardTrucks=[{x:-13,z:2962},{x:13,z:2954}];

// Translucent shafts and ground pools keep the lamps visible in daylight
// without adding multiple shadow maps to the valley.
function searchlight(group,map){
  const paint=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{tint:{value:new T.Color()}},
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;uniform vec3 tint;
      void main(){gl_FragColor=vec4(tint,.06+.26*pow(v.y,3.));}`
  });
  const beam=new T.Mesh(new T.CylinderGeometry(.015,1,1,24,1,true),paint);
  const pool=new T.Mesh(new T.PlaneGeometry(2.6,2.6),new T.MeshBasicMaterial({
    map,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.88
  }));
  const lamp=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  lamp.scale.setScalar(3.4);
  group.add(beam,pool,lamp);
  const up=new V(0,1,0),axis=new V();
  return (from,to,width,color)=>{
    lamp.position.copy(from);
    beam.position.lerpVectors(from,to,.5);
    axis.subVectors(from,to);
    beam.scale.set(width,axis.length(),width);
    beam.quaternion.setFromUnitVectors(up,axis.normalize());
    pool.position.copy(to);pool.scale.setScalar(width);
    pool.rotation.x=-PI/2-Math.atan((land(to.x,to.z+1)-land(to.x,to.z-1))*.5);
    paint.uniforms.tint.value.setHex(color);
    pool.material.color.setHex(color);lamp.material.color.setHex(color);
  };
}

function aircraft(scene,colors){
  const group=new T.Group(),model=buildHelicopter(colors);
  scene.add(group);group.add(model.root);
  const shade=shadow(group,12,15);
  model.setSpinning(true);
  group.visible=false;
  function fly(dt,x,y,z,yaw,bank,pitch){
    model.root.position.set(x,y,z);
    model.root.rotation.set(pitch,yaw,bank,'YXZ');
    model.spin(dt);
    shade.position.set(x,land(x,z)+.19,z);
    shade.material.opacity=1-smooth(y,12,65);
  }
  return {group,fly,p:model.root.position};
}

function motorPool(scene,person,map){
  const group=new T.Group(),posts=[],squad=[];
  scene.add(group);group.visible=false;
  for(const {x:truckX,z:end} of yardTrucks){
    const side=Math.sign(truckX),x=side*12,z=2980;
    const source=new V(x,8.55,z);
    const beacon=place(group,new T.Sprite(new T.SpriteMaterial({
      map,depthWrite:false,transparent:true,color:0xff2110,blending:T.AdditiveBlending
    })),x,9.3,z);
    place(group,new T.Mesh(new T.CylinderGeometry(.28,.28,.72,12),
      new T.MeshBasicMaterial({color:0xff3328})),x,8.6,z);
    posts.push({side,source,beacon,light:searchlight(group,map)});
    place(group,parkedTruck(),truckX,land(truckX,end),end).rotation.y=PI;
    for(let i=0;i<2;i++){
      const start=new V(side*(5+2*i),0,2986-4*i);
      const dest=new V(side*10,0,end+2+i*2);
      const soldier=person(group,true);
      soldier.root.rotation.y=Math.atan2(dest.x-start.x,dest.z-start.z);
      squad.push({soldier,start,dest,seconds:start.distanceTo(dest)/5.5});
    }
  }
  return (s,dt)=>{
    group.visible=s.stage==='yard'||s.stage==='tank'&&s.p.z>2860;
    if(!group.visible)return;
    const t=s.t-(s.escapeTime??0);
    for(const {source,side,beacon,light} of posts){
      const x=side*8*sin(1.65*t+side),z=2976+10*cos(1.2*t+side);
      light(source,new V(x,land(x,z)+.17,z),4.3,0xffedb0);
      beacon.scale.setScalar(2+4*(1+sin(11*t+side)));
    }
    for(const {soldier,start,dest,seconds} of squad){
      const progress=clamp(t/seconds,0,1);
      const p=soldier.root.position.lerpVectors(start,dest,progress);
      p.y=land(p.x,p.z)+.09;
      soldier.move(progress<1?5.5:0,dt);
    }
  };
}

export function response(world,person){
  const {scene,fx}=world;
  const signal=world.flag.root.children.filter(o=>o.material?.transparent);
  const map=texture(96,96,g=>{
    const glow=g.createRadialGradient(48,48,0,48,48,48);
    glow.addColorStop(0,'white');glow.addColorStop(.54,'#ffffff96');glow.addColorStop(1,'#ffffff00');
    g.fillStyle=glow;g.fillRect(0,0,96,96);
  });
  const yard=motorPool(scene,person,map);
  const raven=aircraft(scene,{paintwork:'#343844',trim:0xff4522,ink:'#ff603b',number:'09',code:'R A V E N'});
  const kestrel=aircraft(scene,{transport:true,paintwork:'#596556',trim:0x00cfb5,number:'07',code:'K E S T R E L'});
  const spot=searchlight(raven.group,map);
  const danger=ring(raven.group,0,0,0,zoneRadius,0xff321b,.56);
  const clock=ring(raven.group,0,0,0,zoneRadius,0xffce79,.24);
  const drop=world.rounds.create('interceptor'),path=new V(),release=new V();
  drop.visible=false;drop.scale.setScalar(.52);
  const lights=new T.Group();scene.add(lights);lights.visible=false;
  const pad=ring(lights,pickup.x,.19,pickup.z,9.8,0x43ffb6,.45);
  pad.rotation.x=-PI/2;
  for(let i=0;i<12;i++){
    const angle=i*PI/6;
    const glow=new T.Sprite(new T.SpriteMaterial({map,color:0x22ffb0,depthWrite:false,blending:T.AdditiveBlending}));
    place(lights,glow,pickup.x+10*cos(angle),.43,pickup.z+10*sin(angle)).scale.setScalar(2);
  }
  function update(s,dt){
    yard(s,dt);
    const {stage,p,age:t}=s;
    const hold=stage==='hold',leaving=stage==='departure';
    const road=stage==='tank'&&p.z>2480;
    const escape=hold||stage==='landed'||stage==='pickup'||leaving;
    world.flag.cloth.material.color.set(escape?0x62ffdb:0xffffff);
    for(const mesh of signal)mesh.visible=!escape;
    raven.group.visible=road||hold&&t<21;
    if(!raven.group.visible||!s.zone)drop.visible=false;
    kestrel.group.visible=escape;
    lights.visible=escape;
    let volume=0;
    if(raven.group.visible){
      const peel=hold?smooth(t,17.9,21):1-smooth(p.z,2480,2580);
      const x=road?p.x+15*sin(.55*t)+42*(1-smooth(t,0,4))+peel*85:
        -18+8*sin(.56*t)-peel*92;
      const y=(road?12:13)+1.4*cos(2*t)+peel*38;
      const z=road?p.z-39-7*cos(.75*t):-2846+6*sin(.85*t);
      const aim=s.zone||p;
      const end=new V(aim.x,land(aim.x,aim.z)+.22,aim.z);
      raven.fly(dt,x,y,z,Math.atan2(aim.x-x,aim.z-z),.18*cos(t),-.08);
      spot(new V(x,y-.8,z),end,s.zone?zoneRadius:3.5,s.zone?0xff421c:0xffdc8a);
      clock.visible=danger.visible=!!s.zone;
      if(s.zone){
        for(const circle of [clock,danger]){
          circle.position.copy(end);
          circle.rotation.x=-PI/2-Math.atan((land(end.x,end.z+1)-land(end.x,end.z-1))*.5);
        }
        const left=warningTime-(t-s.zone.start);
        clock.scale.setScalar(left/warningTime);
        if(left<.6){
          if(!drop.visible)release.set(x,y-1.4,z);
          drop.visible=true;
          drop.position.lerpVectors(release,end,1-left/.6);
          orient(drop,path.subVectors(end,release));
        }else drop.visible=false;
        danger.material.color.setHex(sin(t*18)>0?0xff391b:0xff8645);
      }
      volume=(1-peel)*(road ? .33 : .46);
    }
    if(escape){
      const time=hold?t:arrival;
      const remaining=1-smooth(time,4,arrival);
      const rise=leaving?smooth(t,0,4):0;
      const flight=leaving?Math.max(0,t-2):0;
      const x=pickup.x+remaining*61-17*smooth(flight,0,5);
      // Cut from the orbit above the fort to a later leg over the lake.
      const travel=flight<4.5?flight*flight*6:386+(flight-4.5)*64;
      const z=pickup.z-remaining*8+travel;
      const y=1.54+remaining*38+smooth(remaining,0,.27)*6+rise*41+flight*6;
      kestrel.fly(dt,x,y,z,-1.28*smooth(remaining,0,.32)-.13*sin(flight*.6),.09*sin(flight)*rise,.17*rise);
      volume=Math.max(volume,.65*(1-remaining));
      if(y<8&&Math.floor(t*15)!==Math.floor((t-dt)*15)){
        fx.dust(new V(x+7*sin(t*14),.13,z+7*cos(t*14)),1);
      }
    }
    return volume;
  }
  function cameraShot(camera,s){
    const t=s.age,p=kestrel.p;
    const arc=t<6.5?t*.52-1.28:PI+.56-.08*(t-6.5);
    const radius=t<6.5?14+t*.85:22+(t-6.5)*2;
    camera.position.set(p.x+sin(arc)*radius,p.y+3+.69*t,p.z+cos(arc)*radius);
    camera.lookAt(p.x,p.y,p.z+(t<6.5?0:9));
    return p;
  }
  return {update,cameraShot};
}
