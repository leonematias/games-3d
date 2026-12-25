import * as T from 'three';
import {doll} from './doll.js';
import {sailboat,raceCar} from './toys.js';
import {clone} from '/games-3d/static/castle-siege/vendor/SkeletonUtils.js';
import {santa} from '../rooftop-run/models.js';
import {sleigh} from '../rooftop-run/world.js';
import {loadRig} from './actor.js';
import {V,group,mesh,box,rod,oval,tube,pi,halo,bake,rand,white,iron,shadow,clamp} from './mesh.js';

export function sky(scene){
  const uniforms={night:{value:0}};
  const sky=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms,
    vertexShader:'varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 dir;uniform float night;
    void main(){
      vec3 d=normalize(dir);float y=smoothstep(-.04,.75,d.y);
      vec3 noon=mix(vec3(.96,.98,1.),vec3(.39,.68,.91),y);
      vec3 dusk=mix(vec3(1.,.5,.26),vec3(.13,.18,.39),y);
      vec3 blue=mix(vec3(.17,.2,.36),vec3(.012,.033,.112),y);
      vec3 c=mix(mix(noon,dusk,min(1.,night*2.)),blue,max(0.,night*2.-1.));
      vec2 q=d.xy*213.+d.z*76.;
      float star=fract(sin(dot(floor(q),vec2(13.81,41.76)))*15731.1);
      c+=night*step(.993,star)*(1.-smoothstep(.0,.29,length(fract(q)-.5)));
      float r=distance(d,normalize(vec3(-.196,.842,1.)));
      c+=night*(.28*exp(-r*12.)+1.-smoothstep(.036,.037,r));
      gl_FragColor=vec4(c,1.);
    }`});
  const dome=mesh(scene,new T.SphereGeometry(65,24,16),sky);dome.renderOrder=-5;
  return (pos,night)=>{dome.position.copy(pos);uniforms.night.value=night};
}
export function flame(scene){
  const g=group(scene,-2.53,1.851,-12.465);
  const lamp=new T.PointLight(0xff7927,2,3);g.add(lamp);lamp.position.z=.32;
  const smoke=Array.from({length:12},()=>{
    const puff=new T.Sprite(new T.SpriteMaterial({map:halo,color:0xd8c7b2,transparent:true,depthWrite:false}));
    g.add(puff);return puff;
  });
  const tongues=[];
  for(let i=0;i<18;i++){
    const flame=new T.Sprite(new T.SpriteMaterial({map:halo,blending:T.AdditiveBlending,color:i%2?0xff4c0e:0xffae32,depthWrite:false}));
    g.add(flame);flame.position.set(-.608+rand()*1.216,0,rand()*.189);tongues.push(flame);
  }
  return (t,amount)=>{
    g.visible=amount>0;lamp.intensity=amount*(2.2+.41*Math.sin(t*23));
    smoke.forEach((o,i)=>{
      const age=(t*.69+i/12)%1;
      o.position.set(.32*Math.sin(17*i)+.087*Math.sin(t*3+i),.271+.55*age,.123+.06*age);
      o.scale.setScalar(.078+age*.278);o.material.opacity=.245*amount*Math.sin(age*pi);
    });
    tongues.forEach((o,i)=>{
      const h=amount*(.18+.25*(1+Math.sin(t*(8+i%7)+i)));
      o.scale.set(.232,h,1);o.position.y=h*.26;o.material.opacity=amount;
    });
  };
}
export async function flight(scene){
  const [actor,deer]=await Promise.all([santa(),loadRig('red-deer')]);
  const rig=group(scene);rig.visible=false;
  const sled=sleigh(rig,0,0,0);sled.scale.setScalar(1.026);sled.rotation.y=pi;
  rig.add(actor.root);actor.root.scale.setScalar(1.39);actor.root.position.set(0,.884,.029);
  actor.root.rotation.y=pi+.79;actor.play('sit_idle');
  const trim=group(rig);
  for(const side of [-1,1]){
    for(const y of [.545,.942])rod(trim,0xe5ba6c,[side*.639,y,-.902],[side*.639,y,1.018],.016);
    for(let i=0;i<9;i++)oval(trim,0xe4bb6c,side*.641,.734,-.804+i*.214,.015,.023,.023);
    tube(trim,0xe2b476,[[side*.56,.114,-.76],[side*.56,.193,-1.123],[side*.56,.398,-1.391],[side*.56,.54,-1.273],[side*.56,.438,-1.21]],.036);
  }
  bake(trim);
  const herd=[];
  const contact=group(scene,0,8.784,0);
  shadow(contact,-.8,0,1.04,3.52,1.896);
  shadow(contact,2.02,0,1.04,3.41,2.76);
  contact.visible=false;
  for(const side of [-1,1]){
    const animal=clone(deer.scene);rig.add(animal);
    rig.updateMatrixWorld(true);
    const height=new T.Box3().setFromObject(animal).getSize(V()).y;
    animal.scale.multiplyScalar(1.853/height);animal.rotation.y=pi;
    animal.position.set(side*.604,.32,-2.829+side*.38);
    animal.traverse(o=>{o.frustumCulled=false});
    const mixer=new T.AnimationMixer(animal);
    const clip=name=>mixer.clipAction(deer.animations.find(c=>c.name===name)).play();
    const run=clip('run'),idle=clip('idle');idle.weight=0;mixer.update(side>0?.18:.38);
    herd.push({animal,mixer,side,run,idle});
    tube(rig,0xe5aa51,[[side*.302,1.279,-.35],[side*.704,.873,-1.62],[side*.732,1.271,animal.position.z-.476]],.019);
  }
  rig.rotation.y=-pi/2;
  const follow=new T.PointLight(0xffdfb9,27,7);rig.add(follow);follow.position.set(-2.41,2.627,-1.713);
  return {rig,contact,update(dt,t){
    contact.visible=t>5.16;
    rig.visible=true;
    const f=1-(1-clamp((t-.48)/5.38,0,1))**2;
    rig.position.set(-15.43+f*14.63,8.833+2.91*(1-f)+Math.sin(f*pi)*1.72,1.04);
    rig.rotation.x=.07*Math.sin(f*pi*2);
    actor.update(dt);
    for(const {mixer,animal,side,run,idle} of herd){
      idle.weight=T.MathUtils.smoothstep(t,4.9,5.7);run.weight=1-idle.weight;
      mixer.update(dt*(.91-.35*f));animal.position.y=-.035+.29*(1-idle.weight)+.101*run.weight*Math.sin(t*6+side);
    }
  }};
}
const colors=[0xcf2031,0x128065,0x3160a2];
export const giftFor={
  nene:{id:'ball',message:'¡Una pelota!'},
  nene2:{id:'sailboat',message:'¡Un velero!',yaw:2.25},
  nene3:{id:'raceCar',message:'¡Un autito de carreras!',yaw:1.84},
  nena:{id:'doll',message:'¡Una muñeca!',yaw:2.43}
};
export function gifts(scene){
  const presents=colors.map((c,i)=>{
    const root=group(scene),base=group(root),lid=group(root,0,.348,0);
    const ribbon=i?0xece5c8:0xf2b432;
    box(base,c,0,.017,0,.448,.034,.427);
    for(const side of [-1,1]){
      box(base,c,side*.215,.164,0,.018,.323,.427);
      box(base,c,0,.164,side*.204,.422,.323,.019);
      box(base,ribbon,side*.224,.164,0,.005,.325,.062);
      box(base,ribbon,0,.164,side*.214,.066,.325,.005);
    }
    box(lid,c,0,0,0,.475,.077,.45);
    box(lid,ribbon,0,0,0,.479,.081,.062);
    box(lid,ribbon,0,0,0,.066,.081,.454);
    for(const s of [-1,1])tube(lid,ribbon,[[0,.045,0],[.123*s,.146,0],[s*.148,.074,.02],[0,.047,0]],.018);
    bake(base);bake(lid);shadow(root,0,0,0,.968,.824);
    root.scale.setScalar(i?.69:1);root.rotation.y=-.19+i*.654;
    root.visible=false;return {root,lid};
  });
  const football=group(scene);oval(football,white,0,0,0,.173,.173,.173);
  for(let i=0;i<12;i++){
    const a=i*2.4,y=1-(i+.5)/6,k=Math.sqrt(1-y*y);
    const patch=mesh(football,new T.CylinderGeometry(.054,.055,.01,5),iron,.169*k*Math.sin(a),.169*y,.169*k*Math.cos(a));
    patch.quaternion.setFromUnitVectors(V(0,1,0),patch.position.clone().normalize());
  }
  const toys={ball:bake(football),doll:doll(scene),sailboat:sailboat(scene),raceCar:raceCar(scene)};
  for(const toy of Object.values(toys))toy.visible=false;
  let visible;
  return (t,open,character)=>{
    presents.forEach(({root,lid},i)=>{
      const f=clamp((t-6.245-i*.236)/2.44,0,1);
      root.visible=f>0;
      root.position.set(-.83+f*([-1.013,-1.57,-.506][i]),10.16-9.16*f*f+.097*Math.sin(f*pi*8),.54-f*(3.241+i*.119));
      if(!i){lid.position.y=.348+.686*Math.sin(pi*open)-.297*open;lid.position.x=-.566*open;lid.position.z=.432*open;lid.rotation.z=open*pi}
    });
    const {id,yaw}=giftFor[character];
    const gift=open>.01?toys[id]:null;
    if(visible!==gift){
      if(visible)visible.visible=false;
      visible=gift;
      if(gift)gift.visible=true;
    }
    if(!gift)return null;
    gift.position.set(-1.843,1.17+.536*open+.235*Math.sin(pi*open),-2.701);
    gift.rotation.y=yaw===undefined?3*open:yaw+(1-open)*2*pi;
    if(yaw!==undefined)gift.scale.setScalar(.51+.65*open);
    return id;
  };
}
// A single point buffer draws all launches, trails and gravity-driven bursts.
export function fireworks(scene){
  const count=13500,positions=new Float32Array(count*3),colors=new Float32Array(count*3);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage));
  geo.setAttribute('color',new T.BufferAttribute(colors,3).setUsage(T.DynamicDrawUsage));
  const obj=new T.Points(geo,new T.PointsMaterial({size:.231,map:halo,vertexColors:true,blending:T.AdditiveBlending,depthWrite:false,transparent:true}));
  obj.frustumCulled=false;scene.add(obj);
  const bursts=Array.from({length:23},(_,i)=>({
    time:i<7?.87+i*.89:7.1+(i-7)*.225,
    pos:V((rand()-.5)*11,16+rand()*7,6+rand()*5),
    color:new T.Color([0xff3452,0xffbe56,0x5ddcfa,0xff86e9,0xffde87][i%5]),
    sparks:Array.from({length:122},()=>V().randomDirection().multiplyScalar(1.15+rand()*3.13))
  }));
  let n;
  function add(x,y,z,c,f){
    if(n>=count)return;
    const i=n++*3;positions[i]=x;positions[i+1]=y;positions[i+2]=z;
    colors[i]=c.r*f;colors[i+1]=c.g*f;colors[i+2]=c.b*f;
  }
  const gold=new T.Color(0xffdf96);
  return time=>{
    n=0;
    for(const {time:t,pos:p,color,sparks} of bursts){
      const age=time-t;
      if(age<-.8||age>2.36)continue;
      if(age<0){
        for(let i=0;i<26;i++)add(p.x+age*2,p.y+age*9-i*.076,p.z,gold,1-i/26);
      }else for(let j=0;j<sparks.length;j++){
        const v=sparks[j];
        for(let k=0;k<10;k++){
          const a=age-.017*k;if(a<0)break;
          const r=1.45*(1-Math.exp(-1.42*a));
          add(p.x+v.x*r,p.y+v.y*r-1.388*a*a,p.z+v.z*r,k?color:gold,Math.max(0,1-age/(1.36+j%7*.148))*(1-k*.1)*1.8);
        }
      }
    }
    geo.setDrawRange(0,n);geo.attributes.position.needsUpdate=geo.attributes.color.needsUpdate=true;
  };
}
