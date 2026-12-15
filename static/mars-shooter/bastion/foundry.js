import * as T from 'three';
import {assembly,finish,paint,stencil} from '../finish.js';
import {createBlastEffects} from '../blast-effects.js';
import {ichor} from './ichor.js';
import {createTracks} from './tracks.js';
import {createSwarm} from '../swarm.js';
import {createCloseSwarm} from '../close-swarm.js';
import {pivot} from './walkers.js';

const V=T.Vector3,{sin,cos,PI}=Math;
const {seal,iron,plate,coal,gold,rust}=paint;
const ground=()=>0;
const hot=new T.Color(4,1,.22);

function buildYard(scene,g,film){
  const sky=g.world.sky.clone();sky.material=sky.material.clone();
  sky.material.uniforms.night.value=.02;
  scene.add(sky);
  const key=new T.DirectionalLight(0xff9c54,4.8);key.position.set(-15,23,-47);key.castShadow=true;
  Object.assign(key.shadow.camera,{left:-39,right:39,top:33,bottom:-26,near:.5,far:110});
  key.shadow.camera.updateProjectionMatrix();key.shadow.mapSize.set(1536,1536);
  key.shadow.normalBias=.036;key.shadow.bias=-.00019;
  const fill=new T.DirectionalLight(0xc7ddff,1.5);fill.position.set(4,11,6);
  scene.add(key.target,key,fill,new T.HemisphereLight(0xffead9,0x914a38,1.54));
  scene.fog=new T.FogExp2(0xb75832,.014);
  const soil=film.soil.clone();soil.repeat.set(17,17);soil.needsUpdate=true;
  const deck=film.deck.clone();deck.repeat.set(9,15);deck.needsUpdate=true;
  const interior=new T.Group();scene.add(interior);
  function floor(w,l,y,z,map,color){
    const mesh=new T.Mesh(new T.PlaneGeometry(w,l),new T.MeshStandardMaterial({map,color,bumpMap:map,bumpScale:.112,roughness:.78}));
    mesh.rotation.x=-PI/2;mesh.position.set(0,y,z);mesh.receiveShadow=true;
    mesh.material.onBeforeCompile=shader=>{
      shader.uniforms.grit={value:soil};
      shader.fragmentShader='uniform sampler2D grit;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        vec3 dirt=texture2D(grit,vMapUv*.69).rgb;
        float track=sin(vMapUv.x*47.)*.11+cos(vMapUv.y*37.1)*.09;
        diffuseColor.rgb*=.56+dirt*1.58+track;
      `);
    };
    interior.add(mesh);
  }
  floor(170,175,-.04,-19,soil,0xc28259);floor(51,71,0,-.5,deck,0x805d53);
  const mats=finish(g.environment),a=assembly(mats,4);
  const stray=()=>T.MathUtils.seededRandom()-.5;
  for(const d of [-1,1]){
    for(const x of [5,19]){
      a.box(coal,d*x,.005,-.5,.53,.035,71);
      for(let j=0;j<197;j++)a.box(iron,d*x,.031,-35.7+j*.36,.53,.022,.206);
      for(const k of [-1,1])a.box(plate,d*x+k*.341,.024,-.5,.078,.048,71);
    }
    for(let j=0;j<20;j++)a.box(gold,d*4.13,.016,-34+j*3.5,.104,.015,1.41);
    for(let j=0;j<10;j++){
      const z=31-j*8,h=9+stray()*3;
      a.box(iron,d*27,h*.5,z,3,h,7.96);
      a.box(coal,d*25.34,h*.54,z,1.1,h*1.12,.98,.1,[0,0,-d*.113]);
      a.box(plate,d*25,h-.6,z,.91,.53,8);
      a.box(seal,d*25,h-1.21,z,.6,.71,2.39);
      for(let k=0;k<3;k++)a.stripe(0xb7eeff,d*24.664,h-1.22,z-.761+k*.76,.03,.22,.58);
      for(let k=0;k<3;k++)a.drum(k?iron:rust,d*25.2,2.7+k*.51,z,.209,8);
      a.box(seal,d*25,h+1,z,.1,.1,8);
      for(const k of [-3,-1,1,3])a.box(plate,d*25,h+.34,z+k,.1,1.44,.1);
      if(j%3===0){
        a.box(seal,d*27,h+1.5,z,4,3,5);
        a.stripe(hot,d*24.99,h+1.9,z,.04,.39,4);
        a.drum(iron,d*26,h+4,z,.09,6,'y');
        a.stripe(hot,d*26,h+7,z,.2,.2,.2);
      }
    }
    a.box(iron,21*d,5,-38,20,10,5);
    a.box(coal,11*d,3.71,-37.5,3.4,11,3,0,[0,0,-.4*d]);
    for(let j=0;j<12;j++){
      a.box(j%3?iron:coal,d*(12+j*.92),5.3+stray()*2,-34,1,11,2,0,[stray()*.45,0,stray()*.51]);
      a.box(iron,d*(6+stray()*8),.34,-35+stray()*5,1.23,1.48,2.97,0,[stray(),stray(),stray()]);
    }
    a.box(iron,16*d,5,33,21,10,5);
    a.box(coal,d*6.5,6,32,2,12,6);
    a.stripe(hot,d*5.484,6,32,.061,10,.247);
    for(let i=0;i<3;i++){
      a.drum(iron,d*(12+i*3),6,31,1.39,12,'y');
      for(const y of [2,9,10])a.drum(rust,d*(12+i*3),y,31,1.47,.49,'y');
    }
  }
  // Broken trusses outside the breach and a second ridge below the skyline.
  for(const d of [-1,1]){
    for(let j=0;j<5;j++){
      const x=d*(12+3*j),z=-48-j*2;
      a.box(iron,x,6,z,.82,16,.87,0,[.2,0,d*.41]);
      a.box(iron,x+2*d,8,z,5,.58,1,0,[0,0,-.47*d]);
      for(let i=0;i<6;i++)a.box(coal,x+d*(i-1)*.55,10-i*1.29,z,.22,2.33,.37,0,[0,0,-d*.94]);
    }
    for(let j=0;j<25;j++){
      a.box(coal,d*(32+stray()*6),5,46-j*4,9,11+stray()*9,6);
    }
  }
  for(let j=0;j<860;j++){
    const x=stray()*49,z=stray()*64,k=.037+Math.pow(stray()+.5,6)*.354;
    a.box(j%4?iron:rust,x,.011,z,k,k*.41,k*1.4,0,[stray(),stray()*4,stray()]);
  }
  a.box(coal,0,10,33,12,2,5);
  a.box(iron,0,2,40,22,4,6);
  const yard=a.done();interior.add(yard);
  yard.traverse(o=>o.castShadow=false);
  stencil(yard,'BASTION     /     04',8,1.23,0,9.9,30.466,[0,PI,0]);
  const truck=assembly(mats);
  truck.box(coal,0,.47,0,2,.5,3.81,.12);
  truck.box(iron,0,1.19,-1.16,2.1,1.16,1.71,.24);
  truck.box(seal,0,1.45,-1.3,2.13,.41,1.52,.106);
  truck.box(rust,0,.968,.82,2,.54,2.03,.08);
  for(const d of [-1,1])for(const z of [-1.1,.59,1.39])truck.drum(seal,d,.41,z,.441,.408,'x');
  const cab=truck.done();
  const obstacles=[[-11,5],[9,12],[-17,-16],[12,-11],[2,-22],[16,1],[-4,17]].map(([x,z],i)=>{
    const m=cab.clone();interior.add(m);m.position.set(x,0,z);m.rotation.y=i*1.93;return m;
  });
  return {obstacles,sky,interior,key};
}

// Six independently stepping legs and a lowered battering crest telegraph the rush.
export function colossus(scene,env){
  const root=pivot(scene),body=pivot(root,0,3.64),legs=[];
  const m=finish(env),shell=0x422e35,amber=0xb05326;
  const a=assembly(m,1.8);
  a.shell(seal,0,.37,-.51,2.31,2.21,3.61);
  for(let j=0;j<5;j++){
    const k=1-j*.089;
    a.shell(j%2?shell:0x393439,0,1.14,-j*.85,2.57*k,2.01*k,1.497);
    for(const d of [-1,1]){
      a.add(new T.ConeGeometry(.49,2.7*k,7),amber,d*1.4*k,2.854*k,-j*.858,[-.61,0,-d*.414]);
      a.shell(0x9bdd29,d*2.262*k,.637,-j*.854,.19,.67,.354,m.lit);
    }
  }
  a.shell(shell,0,.172,2,1.532,1.55,1.54);
  for(const d of [-1,1]){
    a.shell(0x2b232a,d*1.207,.468,2.19,.921,1.403,1.116);
    for(let j=0;j<4;j++)a.shell(hot,d*(.433+.24*j),.374+j*.139,3.497-j*.106,.135,.132,.18,m.lit);
    const jaw=new T.CatmullRomCurve3([new V(d*1.44,0,2.41),new V(d*1.88,-.87,3.35),new V(d*1.23,-1.35,4.18),new V(d*.43,-.93,4.27)]);
    a.add(new T.TubeGeometry(jaw,14,.343,7),amber,0,0,0);
    for(let j=0;j<6;j++)a.add(new T.ConeGeometry(.18,.87,6),0xf3c779,d*(.31+j*.241),-.7,3.42,[2.9,0,d*-.39]);
  }
  a.add(new T.ConeGeometry(.538,3.4,8),0x713f29,0,1.96,3.28,[.67,0,0]);
  body.add(a.done());
  const l=assembly(m);
  l.shell(shell,1.58,.29,0,2,.538,.67,undefined,[0,0,.22]);
  l.shell(amber,3.1,.582,0,.58,.59,.69);
  l.add(new T.CylinderGeometry(.073,.422,4.53,8),seal,3.742,-1.454,0,[0,0,.28]);
  l.add(new T.ConeGeometry(.41,2.44,7),shell,3.697,.518,0,[0,0,-1.239]);
  const leg=l.done();
  for(const d of [-1,1])for(let j=-1;j<=1;j++){
    const p=pivot(root,d*.84,3.624,j*1.54);p.scale.x=d;p.add(leg.clone());legs.push({p,d,j});
  }
  function move(t,charge){
    body.rotation.x=.04*sin(t*9)+.429*charge;body.position.y=3.64+.16*sin(t*6)-.41*charge;
    for(const {p,d,j} of legs){
      p.rotation.y=-j*d*.412+.24*sin(7*t+j*PI+d*1.57);
      p.position.y=3.624+.72*Math.max(0,cos(7*t+j*PI+d*1.57));
    }
  }
  root.visible=false;
  return {root,move};
}

export function foundry(g,film){
  const scene=new T.Scene(),{obstacles,sky,interior,key}=buildYard(scene,g,film);
  const world={glow:g.world.glow,terrain:{heightAt:ground},colony:{surface:ground}};
  const tracks=createTracks(scene,world,{value:0}),swarm=createSwarm(scene,300);
  const close=createCloseSwarm(scene,g.actors);
  const blood=ichor({scene,world,camera:g.camera}),blasts=createBlastEffects(scene,world.terrain,world.glow);
  const bulb=new T.PointLight(0x26ceff,0,12),muzzle=new T.PointLight(0xff8626,0,13);
  scene.add(bulb,muzzle);
  const pose=new T.Object3D(),yAxis=new V(0,1,0),tint=new T.Color();
  function batch(geo,mat,count){
    const mesh=new T.InstancedMesh(geo,mat,count);mesh.count=0;mesh.frustumCulled=false;scene.add(mesh);return mesh;
  }
  const lines=batch(new T.CylinderGeometry(1,1,1,5),new T.MeshBasicMaterial(),1650);
  const fumes=batch(new T.PlaneGeometry(),new T.MeshBasicMaterial({map:world.glow,transparent:true,opacity:.48,depthWrite:false}),220);
  const rings=batch(new T.RingGeometry(.952,1,64),new T.MeshBasicMaterial({side:T.DoubleSide,transparent:true,opacity:.81,depthWrite:false}),18);
  const shocks=[],prints=[];
  function instance(mesh,c){
    if(mesh.count>=mesh.instanceMatrix.count)return;
    pose.updateMatrix();mesh.setMatrixAt(mesh.count,pose.matrix);mesh.setColorAt(mesh.count++,c);
  }
  function rod(p,q,w,c){
    const dir=q.clone().sub(p);
    pose.position.lerpVectors(p,q,.5);pose.scale.set(w,dir.length()+w,w);
    pose.quaternion.setFromUnitVectors(yAxis,dir.normalize());instance(lines,c);
  }
  const white=new T.Color(2,5,8),cyan=new T.Color(.02,1.35,4);
  function arc(p,q,power=1,t=0){
    const n=6+Math.round(p.distanceTo(q)*1.24);
    for(let branch=0;branch<3;branch++){
      let old=p;
      const width=branch?.016:.051;
      for(let j=1;j<=n;j++){
        const k=j/n,v=p.clone().lerp(q,k);
        const r=Math.sin(k*PI)*(.114+.183*branch)*power*.58;
        // Move the filaments through coherent waves instead of resampling
        // every vertex independently on each frame.
        const a=j*2.41+branch*9.87+t*19;
        v.add(new V(sin(a)+.45*cos(j*5.3+t*34),cos(a*1.43)+.37*sin(j*3.2-t*24),sin(a*.85)).multiplyScalar(r));
        rod(old,v,width*power,branch?cyan:white);
        if(!branch&&j%4===2)rod(v,v.clone().add(new V(.48*cos(a),-.45+.31*sin(a),-.32)),.019,cyan);
        old=v;
      }
    }
  }
  function ring(p,r,c=cyan){
    pose.position.copy(p);pose.position.y=.112;pose.rotation.set(-PI/2,0,0);
    pose.scale.setScalar(r);instance(rings,c);
  }
  // Share the warmed arc, flare and ring batches with the primary weapon.
  // First flash over to real contacts, then carry the charge around the rim.
  function discharge(center,contacts,radius,u,t){
    const core=center.clone().setY(3.6),rim=radius*(1-(1-u)**3),power=1-u*u;
    bulb.position.copy(core);bulb.intensity=370*(1-u)**3;
    ring(center,rim,tint.copy(cyan).multiplyScalar(power));
    ring(center,.96*rim,tint.copy(white).multiplyScalar(power));
    ring(center,.82*rim,tint.copy(cyan).multiplyScalar(.46*power));
    const n=Math.min(7,contacts.length);
    if(u<.36)for(let i=0;i<n;i++)arc(core,contacts[Math.floor(i*contacts.length/n)],1.45*(1-u),t);
    let last;
    for(let i=0;i<=96;i++){
      const a=2*PI*i/96,y=.44+.36*sin(19*a+t*43)+.55*sin(5*a-t*22)**2;
      const v=new V(sin(a)*rim,y,cos(a)*rim).add(center);
      if(last)rod(last,v,.076*power,white);
      last=v;
      if(i%4||i===96)continue;
      pose.position.copy(v);pose.quaternion.copy(g.camera.quaternion);
      pose.scale.setScalar((4+2*y)*power);instance(fumes,cyan);
      if(i%12===0){
        if(u<.48)arc(core,v,1.54*(1-u),t);
        else arc(v,v.clone().add(new V(sin(a)*1.7,3*y,cos(a)*1.7)),power,t);
      }
    }
  }
  function smoke(p,t,size,c,n=7){
    for(let j=0;j<n;j++){
      const u=(j/n+t*.651)%1;
      pose.position.copy(p).add(new V(u*(sin(j*9.4+t)*.57+.39),u*2.81,u*1.37).multiplyScalar(size));
      pose.quaternion.copy(g.camera.quaternion);pose.scale.setScalar((.88+u*2.4)*size*(1-u**6));
      instance(fumes,tint.setHex(c));
    }
  }
  function begin(dt){
    lines.count=fumes.count=rings.count=0;
    bulb.intensity=muzzle.intensity=0;tracks.reset();blood.update(dt);blasts.update(dt);
    for(let j=prints.length-1;j>=0;j--){
      const f=prints[j],u=(f.age+=dt)/.76;
      if(u>=1){prints.splice(j,1);continue;}
      for(let i=0;i<9;i++){
        const r=(.48+u*1.05)*f.size;
        pose.position.copy(f.p).add(new V(sin(i*2.4)*r,.14+u*.59,cos(i*2.4)*r));
        pose.quaternion.copy(g.camera.quaternion);
        pose.scale.setScalar(f.size*(1.94+u)*(1-u*u));
        instance(fumes,tint.setHex(0xbb764e));
      }
    }
    for(let j=shocks.length-1;j>=0;j--){
      const s=shocks[j];s.age+=dt;
      if(s.age>.59)shocks.splice(j,1);
      else ring(s.p,s.size*(1-(1-s.age/.62)**2),tint.copy(cyan).multiplyScalar(1-s.age/.62));
    }
  }
  function finishFrame(dt,t,bugs,frames,runners,listener=frames[0].root.position){
    sky.position.copy(g.camera.position);sky.material.uniforms.clock.value=t;
    close(bugs,listener,t,dt);swarm.draw(bugs,t);
    for(const m of frames){
      if(!m.root.visible)continue;
      for(const stack of m.stacks)smoke(stack.getWorldPosition(new V()),t+m.root.position.x,.65,0x191416);
      if(m.hp<58)smoke(m.body.getWorldPosition(new V()).add(new V(-1,1.8,0)),t,1.84,0x1e1616,14);
    }
    if(interior.visible)for(const d of [-1,1])smoke(new V(d*12,6,-34),t*.51,6,0x412629,14);
    for(const m of [lines,fumes,rings]){
      if(!m.count)continue;
      m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true;
    }
    tracks.group(bugs,t);tracks.group(frames,t);tracks.group(runners,t);
  }
  return {scene,interior,key,smoke,swarm,obstacles,bulb,muzzle,blood,blasts,rod,arc,ring,discharge,begin,finishFrame,hot,
    footfall(p,size=1){prints.push({p:p.clone(),size,age:0});},
    shock(p,size){shocks.push({p:p.clone(),size,age:0});},clear(){shocks.length=prints.length=0;blood.clear();blasts.update(4);}};
}
