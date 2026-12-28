import * as T from 'three';
import {bake,box,cyl,group,halo,maps,mesh,oval,panel,pi,rod,tube,V,white} from '../navidad/mesh.js';
import {soft} from './house.js';
import {level} from './upperPlan.js';
import {rearX} from './walk.js';

const smooth=T.MathUtils.smoothstep;
const basic=color=>new T.MeshBasicMaterial({color});
const glow=(parent,x,y,z,color,size)=>{
  const o=new T.Sprite(new T.SpriteMaterial({map:halo,color,blending:T.AdditiveBlending,depthWrite:false}));
  o.position.set(x,y,z);o.scale.setScalar(size);parent.add(o);
  return o;
};

export function wardrobe(hall,hero){
  const frame=group(hall,-.348,0,.712);frame.rotation.y=pi/2;
  const leaves=[-1,1].map(s=>{
    const hinge=group(frame,-.246+s*.246,0,.228);
    box(hinge,'cherry',-s*.123,.952,0,.241,1.862,.023);
    const u=-s*.206;
    tube(hinge,0xa99c8c,[[u,.81,.01],[u,.897,.047],[u,.991,.01]],.008);
    return bake(hinge);
  });
  const lining=group(frame,-.246,0,0);
  box(lining,0x213044,0,.752,-.146,.453,1.415,.027);
  for(const y of [.28,1.369])box(lining,0xd6994b,0,y,-.123,.3,.009,.01);
  for(const x of [-.15,.15])box(lining,0xd6994b,x,.825,-.123,.009,1.097,.01);
  for(const y of [.69,1.04])rod(lining,0xb97930,[0,y,-.133],[0,y,.021],.019);
  bake(lining);
  const jewel=glow(frame,-.246,.751,.108,0x2ddafa,.29);
  const sword=group(frame),gold=0xf4b341;
  // Faceted blade, wrapped grip, quillons and an inset blue stone.
  rod(sword,0x3b2556,[0,-.098,0],[0,.092,0],.02);
  for(let i=0;i<6;i++)cyl(sword,gold,0,-.063+i*.027,0,.021,.006);
  oval(sword,gold,0,-.109,0,.035,.038,.035);
  tube(sword,gold,[[-.141,.127,0],[-.111,.096,0],[0,.104,0],[.111,.096,0],[.141,.127,0]],.021);
  oval(sword,gold,0,.101,0,.052,.057,.032);
  for(const s of [-1,1]){
    mesh(sword,new T.OctahedronGeometry(.033),basic(0x50f6ff),0,.102,s*.031);
    rod(sword,s<0?0x82aecb:0xe2faff,[s*.017,.131,0],[s*.012,.629,0],.023,.018);
  }
  rod(sword,0xe9ffff,[0,.614,0],[0,.72,0],.031,0);
  bake(sword);
  const home=V(-.246,.65,.05);
  let swing=0;
  return (dt,opened,owned,kid,held,asleep)=>{
    sword.visible=!asleep;
    swing=T.MathUtils.clamp(swing+(opened?1:-1)*dt*1.95,0,1);
    leaves.forEach((leaf,i)=>leaf.rotation.y=(i?1:-1)*1.64*smooth(swing,0,1));
    jewel.visible=opened&&!owned;
    if(!owned){
      if(sword.parent!==frame)frame.add(sword);
      sword.position.copy(home);sword.rotation.set(0,0,0);
    }else{
      if(sword.parent!==hero)hero.add(sword);
      if(held){
        hero.worldToLocal(kid.bones.RightHand.getWorldPosition(sword.position));
        sword.position.z+=.038;
        sword.rotation.set(.68,.05,.08);
      }else{
        sword.position.set(.241,1.076,-.139).add(hero.children.find(o=>o.visible).position);
        sword.rotation.set(0,0,pi-.58);
      }
    }
  };
}

// A small canvas per screen. Only the powered, visible displays need uploads.
function display(parent,x,y,z,yaw,width,height,draw){
  const canvas=document.createElement('canvas');
  canvas.width=512;canvas.height=288;
  const ctx=canvas.getContext('2d'),texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  const surface=new T.MeshBasicMaterial({map:texture});
  panel(parent,surface,x,y,z,width,height,yaw);
  const led=basic(0xe34428);
  oval(parent,led,x,y-height/2-.009,z,.004,.004,.004);
  let frame;
  return (on,time)=>{
    const next=on?Math.floor(time*10):-1;
    if(next===frame||!parent.visible&&on)return;
    frame=next;led.color.set(on?0x58ffbd:0xe34428);
    const sky=ctx.createLinearGradient(0,0,170,288);
    sky.addColorStop(0,on?'#13467f':'#111624');sky.addColorStop(1,on?'#ffa695':'#2e3841');
    ctx.fillStyle=sky;ctx.fillRect(0,0,512,288);
    if(on)draw(ctx,time);
    texture.needsUpdate=true;
  };
}
export function screens(rooms){
  const laptop=display(rooms[4],-4.882,.916,-.935,pi/2,.369,.211,(c,t)=>{
    c.fillStyle='#ffe8ad';c.beginPath();c.arc(364,145,53,0,2*pi);c.fill();
    for(let j=0;j<3;j++){
      c.fillStyle=['#804f75','#483c66','#192844'][j];c.beginPath();c.moveTo(0,288);
      for(let i=0;i<=16;i++)c.lineTo(i*32,166+36*j+25*Math.sin(i*.61+2*j)+11*Math.cos(i*2));
      c.lineTo(512,288);c.fill();
    }
    c.fillStyle='white';c.font='bold 33px system-ui';c.fillText('¡Hola!',35,63);
    for(let i=0;i<5;i++){
      c.fillStyle=['#7cedf1','#fff0ad','#f68b79','#cbabff','#71e2ad'][i];
      c.beginPath();c.roundRect(172+i*36,246-4*Math.sin(t*2+i),25,25,6);c.fill();
    }
  });
  const angle=pi*.254;
  const tv=display(rooms[2],rearX(-5.599)+.04*Math.sin(angle),1.265,.253+.04*Math.cos(angle),angle,.71,.404,(c,t)=>{
    c.drawImage(maps.screen.image,-22+19*Math.sin(t*.32),0,556,288);
    c.fillStyle='#cc3648';c.fillRect(18,16,81,32);
    c.fillStyle='white';c.font='bold 22px system-ui';c.fillText('VIVO',29,40);
    c.fillStyle='#102748ee';c.fillRect(0,211,512,77);
    c.fillStyle='white';c.font='bold 32px system-ui';c.fillText('Buenos Aires',19,248);
    c.fillStyle='#ffe49a';c.fillText('26°',433,248);
    c.beginPath();c.arc(391,236,16+2*Math.sin(t*3),0,2*pi);c.fill();
    c.font='17px system-ui';
    for(let i=0;i<2;i++)c.fillText('Tarde soleada    •    Viento suave    •    El tiempo hoy    •',12+512*i-t*40%512,277);
  });
  return (time,state)=>{laptop(state.laptop,time);tv(state.tv,time)};
}

export function barbecue(yard){
  const fire=group(yard,-9.335,.805,-1.895),embers=group(fire);
  for(let i=0;i<32;i++){
    const coal=mesh(embers,new T.DodecahedronGeometry(.051),i%3?0xb83712:0xffad24,
      .124*Math.sin(i*1.42),.035,(i%8-3.5)*.094);
    coal.rotation.set(i,i*.6,i);coal.scale.y=.72;
  }
  bake(embers);
  const heat=glow(fire,.08,.176,0,0xff681d,1.34);
  const flames=Array.from({length:13},(_,i)=>{
    const f=group(fire,Math.cos(i*2.4)*.123,.041,(i-6)*.056);
    rod(f,basic(0xff751d),[0,0,0],[.04,.289,.022],.047,.002);
    rod(f,basic(0xffe585),[.018,0,0],[.067,.191,.013],.039,.002);
    return f;
  });
  const sparks=Array.from({length:9},()=>oval(fire,basic(0xffc258),0,0,0,.006,.013,.006));
  return (t,on)=>{
    fire.visible=on;
    if(!on||!yard.visible)return;
    heat.material.opacity=.69+.13*Math.sin(t*14);
    flames.forEach((f,i)=>{
      f.scale.y=.73+.28*Math.sin(8*t+i*1.9)+.28*Math.cos(13*t-i);
      f.rotation.x=.16*Math.sin(10*t+i);
    });
    sparks.forEach((s,i)=>{
      const u=(t*(.78+i*.023)+i*.42)%1;
      s.position.set(.07*Math.cos(i+t),.17+u*.51,.28*Math.sin(i*2.2+u));
      s.scale.setScalar(.01*(1-u));
    });
  };
}

export function garden(yard){
  const pour=group(yard,-6.317,.235,.56),can=group(pour),flowers=[];
  const teal=0x09978e;
  cyl(can,teal,0,0,0,.118,.218);
  cyl(can,0xffca59,0,.103,0,.122,.019);
  cyl(can,0x224545,0,.115,0,.103,.006);
  tube(can,teal,[[-.08,.094,0],[0,.234,0],[.09,.089,0]],.016);
  tube(can,teal,[[-.089,.064,0],[-.212,0,0],[-.095,-.093,0]],.018);
  rod(can,teal,[.061,-.065,0],[.29,.126,0],.041,.021);
  rod(can,0xffca59,[.286,.123,0],[.338,.147,0],.026,.057);
  bake(can);
  const drops=Array.from({length:36},()=>oval(pour,basic(0x9de9ff),0,0,0,.006,.018,.006));
  for(let i=0;i<5;i++){
    const plant=group(pour,0,0,.02+i*.269-.56);
    for(let j=0;j<3;j++){
      const x=.078*Math.cos(j*2.1+i),y=.311+.049*Math.sin(i*4+j*2),z=.088*Math.sin(j*2.1+i);
      rod(plant,0x367238,[0,0,0],[x,y,z],.004);
      for(let k=0;k<6;k++){
        const a=k*pi/3;
        oval(plant,[0xff3d66,0xffae35,0xfff5e2][(i+j)%3],x+.03*Math.sin(a),y+.014*Math.sin(a),z+.027*Math.cos(a),.022,.016,.023);
      }
      oval(plant,0xffd353,x,y+.012,z,.018,.018,.018);
    }
    flowers.push(bake(plant));
  }
  return (t,watered,kid)=>{
    can.visible=t>=0&&t<4.9;
    const u=smooth(t,.25,4.48),tilt=smooth(t,0,.6)*(1-smooth(t,4.22,4.9));
    can.rotation.z=-tilt*1.02;
    if(can.visible){
      // Step along the row. Keep the curved handle in the child's hand.
      const model=kid.root.children.find(o=>o.visible);
      model.position.x=(.73-1.076*u)*(1-smooth(t,4.45,4.9));
      const grip=pour.worldToLocal(kid.bones.RightHand.getWorldPosition(V()));
      can.position.copy(grip).sub(V(-.207,0,0).applyQuaternion(can.quaternion));
    }
    const mouth=V(.338,.147,0).applyQuaternion(can.quaternion).add(can.position);
    drops.forEach((d,i)=>{
      d.visible=can.visible&&tilt>.58;
      if(!d.visible)return;
      const f=(t*3.8+i*.618)%1;
      d.position.set(mouth.x+.19*f+.061*Math.sin(2*i),mouth.y-f*f*.67,mouth.z+.079*Math.cos(i*1.4));
    });
    flowers.forEach((f,i)=>{
      f.visible=watered||t>0;
      f.scale.setScalar(watered?1:smooth(u*4.5,i-.3,i+.55));
    });
  };
}

// Location of the spout, followed by the direction to face at the basin.
export const sinks={
  bath:[-2.681,0,4.645,pi/2],shared:[-2.98,level,-.136,pi],suite:[3.825,level,-1.074,0]
};
export function washing(scene){
  const sink=group(scene);
  const stream=new T.MeshBasicMaterial({color:0xb1ebff,transparent:true,opacity:.72});
  const water=cyl(sink,stream,0,.806,-.04,.012,.246);
  water.rotation.x=.35;
  const foam=Array.from({length:34},(_,i)=>oval(sink,i%3?white:basic(0xa6eaff),0,0,0,.013,.013,.013));
  return (room,t,kid)=>{
    sink.visible=!!sinks[room]&&t<3.8;
    if(!sink.visible)return;
    const [x,y,z,yaw]=sinks[room];
    sink.position.set(x,y,z);sink.rotation.y=yaw;
    const amount=smooth(t,0,.38)*(1-smooth(t,3.23,3.8));
    water.scale.x=water.scale.z=amount*(.012+.002*Math.sin(t*28));
    // Bring the two raised forearms together under the tap.
    for(const [side,s] of [['Right',-1],['Left',1]]){
      const arm=kid.bones[side+'Arm'],hand=kid.bones[side+'Hand'];
      const shoulder=arm.getWorldPosition(V());
      const current=hand.getWorldPosition(V()).sub(shoulder).normalize();
      const target=sink.localToWorld(V(s*.042+.029*Math.cos(10*t),.861+s*.022*Math.sin(10*t),-.128));
      const rotation=new T.Quaternion().setFromUnitVectors(current,target.sub(shoulder).normalize());
      const q=arm.parent.getWorldQuaternion(new T.Quaternion());
      arm.quaternion.premultiply(q.clone().invert().multiply(rotation).multiply(q));
    }
    foam.forEach((b,i)=>{
      const u=(t*2.6+i*.618)%1,r=.095*u;
      b.position.set(.031*Math.cos(10*t)+r*Math.cos(i*2.4),.833+.05*Math.sin(u*pi)-.14*u**4,
        -.079+r*Math.sin(i*2.4));
      b.scale.setScalar(amount*(.009+i%4*.004)*(1-u*.68));
    });
  };
}

export function bedtime(upstairs){
  const bed=group(upstairs,4.04,level,1);
  soft(bed,0xffefe0,.619,.633,0,.452,.129,.882,.06,.018);
  // The edge of the second quilt settles onto the pink bedspread.
  const cloth=new T.PlaneGeometry(1,1,48,40),p=cloth.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i)*1.129-.292,z=-p.getY(i)*1.25;
    const side=smooth(Math.abs(z),.228,.582),foot=smooth(-x,.705,.86);
    const h=.866-.064*smooth(-x,0,.39)+.094*smooth(-x,.44,.63);
    const fold=.012*Math.cos(x*29+z*6)+.009*Math.cos(26*z+4*x);
    p.setXYZ(i,x,.508+(h-.508)*(1-side)*(1-foot)+fold,z);
  }
  cloth.computeVertexNormals();
  const material=new T.MeshStandardMaterial({map:maps.rose,color:0xffdee6,side:T.DoubleSide});
  mesh(bed,cloth,material);
  soft(bed,0xffc7ce,.251,.799,0,.088,.157,.613,.04);
  bake(bed);
  bed.visible=false;
  let sleeper,mask;
  // The Nonos characters share eye positions in bind space. Transform the
  // sleep mask into head space once so it follows the breathing animation.
  function sleepMask(model,head){
    let eyes;
    model.traverse(o=>{if(o.material?.name==='eye_white')eyes=o});
    const m=group(head);
    const navy=0x192958;
    for(const s of [-1,1]){
      oval(m,navy,s*.033,1.276,.136,.042,.03,.018);
      tube(m,navy,[[s*.058,1.276,.137],[s*.085,1.277,.067],[s*.082,1.28,0]],.007);
      tube(m,0xffdd8d,[[s*.019,1.278,.154],[s*.033,1.273,.155],[s*.048,1.278,.154]],.002);
    }
    bake(m);
    const index=eyes.skeleton.bones.indexOf(head);
    m.applyMatrix4(eyes.skeleton.boneInverses[index].clone().multiply(eyes.bindMatrix));
    return m;
  }
  return (sleep,kid,t)=>{
    const hero=kid.root;
    bed.visible=sleep;
    if(sleep){
      sleeper=hero.children.find(o=>o.visible);
      mask??=sleepMask(sleeper,kid.bones.Head);
      mask.visible=true;
      hero.rotation.y=-pi/2;
      const feet=hero.worldToLocal(V(3.43,level+.662+.006*Math.sin(t*2),1));
      sleeper.position.copy(feet);
      sleeper.rotation.x=-pi/2;
      // Keep the standing shadows on the floor, off the foot of the bed.
      for(const o of sleeper.children)if(o.isMesh)o.visible=false;
    }else if(sleeper){
      sleeper.rotation.x=0;sleeper.position.set(0,0,0);
      for(const o of sleeper.children)if(o.isMesh)o.visible=true;
      mask.visible=false;
      sleeper=null;
    }
  };
}
