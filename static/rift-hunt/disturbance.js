import {microstructure} from './microstructure.js';
import * as T from 'three';
import {tracks} from './tracks.js';
import {flight} from './flight.js';

const tau=2*Math.PI,smooth=T.MathUtils.smoothstep;

// A metre-spaced vector field only evaluates the neighbourhood of recent
// contacts. Sampling it once per vertex also keeps hanging droplets attached.
function pressureField(uniforms){
  const bytes=new Uint8Array(256*256*2),sum=new Float32Array(bytes.length);
  const map=new T.DataTexture(bytes,256,256,T.RGFormat);
  map.magFilter=map.minFilter=T.LinearFilter;
  uniforms.pressure={value:map};
  // A herd or running hunter can fill the short-lived slots in seconds.
  // Reserve four long impressions for each of the three fallen predators.
  const quick=36,lasting=12;
  const pulses=Array.from({length:quick+lasting},()=>({born:-100,hold:0}));
  let cursor=0,impression=0,active=false;
  function reset(){
    for(const p of pulses)p.born=-100;
    cursor=impression=0;active=false;bytes.fill(128);map.needsUpdate=true;
  }
  reset();
  function pulse(x,z,t,strength,radius=10,hold=0){
    const slot=hold>1?quick+impression++%lasting:cursor++%quick;
    Object.assign(pulses[slot],{x,z,born:t,strength,radius,hold});
  }
  function update(t){
    if(!active&&!pulses.some(p=>t-p.born<2.1+p.hold))return;
    active=false;sum.fill(0);bytes.fill(128);
    for(const p of pulses){
      const age=t-p.born;
      if(age<0||age>=2.1+p.hold)continue;
      active=true;
      const x=Math.round(p.x),z=Math.round(p.z),reach=Math.ceil(p.radius);
      for(let j=Math.max(-128,z-reach);j<=Math.min(127,z+reach);j++)
        for(let i=Math.max(-128,x-reach);i<=Math.min(127,x+reach);i++){
          const dx=i+.5-p.x,dz=j+.5-p.z,r2=dx*dx+dz*dz;
          if(r2>p.radius*p.radius)continue;
          const r=Math.sqrt(r2),a=age-.038*r;
          if(a<=0)continue;
          // Fast outward push followed by a slower elastic rebound.
          const strength=p.strength*(.22+.61*Math.exp(-.38*r))*(1-smooth(r,.62*p.radius,p.radius));
          const decay=Math.max(0,a-p.hold);
          const w=127*strength*(1-Math.exp(-22*a))*Math.exp(-2.35*decay)*Math.cos(6.9*decay)/Math.max(.45,r);
          const k=((j+128)*256+i+128)*2;
          sum[k]+=dx*w;sum[k+1]+=dz*w;
          bytes[k]=128+Math.round(Math.max(-111,Math.min(111,sum[k])));
          bytes[k+1]=128+Math.round(Math.max(-111,Math.min(111,sum[k+1])));
        }
    }
    map.needsUpdate=true;
  }
  return {reset,pulse,update};
}

// Bucket the actual low branches and hanging plants once. A passing animal
// only tests the surrounding cells, even if a whole valley is planted.
function branches(batches,ground){
  const cells=new Map();
  const key=(x,z)=>x+z*1024;
  for(const {k,items} of batches.values()){
    if(k!==5&&k!==18&&k!==4)continue;
    for(const [m] of items){
      const e=m.elements,x=e[12],z=e[14],y=e[13]+(k===18?.37*e[5]:0);
      const h=y-ground(x,z);
      if(h<2.5||h>10)continue;
      const i=key(Math.floor(x/8),Math.floor(z/8));
      if(!cells.has(i))cells.set(i,[]);
      cells.get(i).push({x,y,z});
    }
  }
  return (x,z)=>{
    const u=Math.floor(x/8),v=Math.floor(z/8);
    let best,score=110;
    for(let j=v-1;j<=v+1;j++)for(let i=u-1;i<=u+1;i++){
      const bucket=cells.get(key(i,j));
      if(!bucket)continue;
      for(const b of bucket){
        const cost=(b.x-x)**2+(b.z-z)**2+1.8*(b.y-5)**2;
        if(cost<score){score=cost;best=b;}
      }
    }
    return best;
  };
}

export function disturbance(scene,{uniforms,ground,land,litter,dry,batches}){
  const press=pressureField(uniforms),prints=tracks(scene,ground,uniforms);
  const birds=flight(scene,uniforms.clock),branch=branches(batches,ground);
  const wakes=Array.from({length:6},()=>new T.Vector4(0,0,-100,0));
  uniforms.wakes={value:wakes};
  const temp=new T.Object3D(),axis=new T.Vector3(),up=new T.Vector3(0,1,0);
  const palette=[0x472913,0x815437,0xae875c,0x573b20,0xaad9de,0xe1faff,0xffffff,0x85babb].map(v=>new T.Color(v));
  const lit=new T.Color();
  let seed,wake;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function pool(g,mat,n){
    const mesh=new T.InstancedMesh(g,mat,n);
    mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.setColorAt(0,lit);mesh.instanceColor.setUsage(T.DynamicDrawUsage);
    mesh.visible=false;scene.add(mesh);
    const items=Array.from({length:n},()=>({born:-100}));
    let cursor=0;
    return {mesh,next:()=>items[cursor++%n],reset(){
      cursor=0;for(const p of items)p.born=-100;
    },draw(t,pose){
      mesh.count=0;
      for(const p of items){
        const age=t-p.born;
        if(age<0||age>p.life||p.born<0)continue;
        pose(p,age);
        temp.updateMatrix();mesh.setMatrixAt(mesh.count,temp.matrix);
        mesh.setColorAt(mesh.count++,lit);
      }
      mesh.visible=mesh.count>0;
      if(mesh.visible)mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
    }};
  }
  // Soft dust and fine spray inside the ballistic fragments. One draw
  // for all puffs. Instance color carries opacity, moisture and age.
  const plume=pool(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{tile:{value:microstructure()}},
    vertexShader:`
      varying vec3 dust;varying vec2 st;
      void main(){
        st=uv;dust=instanceColor;
        vec4 center=modelViewMatrix*instanceMatrix[3];
        center.xy+=position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y);
        dust.x*=smoothstep(.75,3.,-center.z)*(1.-smoothstep(21.,38.,-center.z));
        gl_Position=projectionMatrix*center;
      }`,
    fragmentShader:`
      varying vec3 dust;varying vec2 st;uniform sampler2D tile;
      void main(){
        vec4 n=texture2D(tile,st*.86+vec2(.17,-.22)*dust.z);
        float alpha=smoothstep(.05,.38,.64-length(st-.5)+.52*(n.r-.63));
        vec3 c=mix(vec3(.41,.29,.149),vec3(.75,.87,.87),dust.y);
        gl_FragColor=vec4(c,dust.x*alpha*(.24+.8*n.r));
      }`
  }),48);
  function puff(p,a){
    const u=a/p.life,scale=p.scale*(.32+Math.sqrt(u));
    temp.position.set(p.x+a*p.dx,p.y+u*.38*p.scale,p.z+a*p.dz);
    temp.rotation.set(0,0,0);temp.scale.set(scale,.69*scale,1);
    lit.setRGB(.51*(1-smooth(u,.06,1))*smooth(u,0,.09),p.water?1:0,u);
  }
  const leaves=pool(litter,dry,180);
  const clods=pool(new T.IcosahedronGeometry(1,0),new T.MeshPhongMaterial({
    shininess:18,specular:0x473726
  }),360);
  const spray=pool(new T.IcosahedronGeometry(1,0),new T.MeshPhongMaterial({
    transparent:true,depthWrite:false,opacity:.84,shininess:49,specular:0xffffff
  }),480);
  spray.mesh.renderOrder=4;
  // Track cooldowns per animal, independent of which one the HUD selects.
  const memory=new Map();
  let brushed=0,trailX,trailZ;
  function reset(){
    seed=974;wake=0;memory.clear();brushed=0;trailX=trailZ=Infinity;
    for(const w of wakes)w.set(0,0,-100,0);
    for(const m of [press,prints,birds,leaves,clods,spray,plume])m.reset();
  }
  reset();
  function scatter(x,y,z,t,n,high){
    for(let i=0;i<n;i++){
      const a=tau*rand(),r=rand()*(high?1.55:.42),speed=(high?.55:1.1)+rand()*1.75;
      const vx=Math.sin(a)*speed,vz=Math.cos(a)*speed;
      const px=x+r*Math.sin(a),pz=z+r*Math.cos(a);
      const floor=ground(px+vx,pz+vz)+.02;
      Object.assign(leaves.next(),{x:px,y:y+rand()*(high?.54:.12),z:pz,vx,vz,floor,
        angle:a,high,born:t+rand()*(high?.55:.07),life:high?3.8+rand():1.5+rand(),
        scale:.13+rand()*.22,brightness:.59+rand()*.95});
    }
  }
  function strike(x,z,t,yaw,weight,body=false,hoof=false,crown){
    const h=ground(x,z),water=land&&h<.011&&Math.abs(x-land.river(z))<5.4;
    const y=water?.022:h+.033;
    press.pulse(x,z,t,weight);
    if(water)wakes[wake++%wakes.length].set(x,z,t,weight);
    else{
      if(!body&&!hoof)prints.mark(x,z,yaw,t,undefined,crown);
      scatter(x,y,z,t,body?26:7,false);
    }
    if(body||weight>.42||water){
      for(let j=0;j<(body?10:4);j++){
        const a=rand()*tau;
        Object.assign(plume.next(),{born:t+rand()*.087,x,y,z,water,life:(water?.82:1.37)*(.8+rand()*.48),
          dx:Math.cos(a)*1.16,dz:Math.sin(a)*1.16,scale:weight*(1.09+.66*rand())});
      }
    }
    const n=weight*(water?188:51);
    for(let i=0;i<n;i++){
      const a=rand()*tau,u=Math.sin(a),v=Math.cos(a);
      const radius=.12+.35*rand(),size=rand()**2;
      const speed=(1.3+rand()*3.45)*(1-.38*size);
      const rise=(1.3+rand()*(water?4.82:3.33))*(1-.32*size);
      const vx=u*speed-.64*Math.sin(yaw),vz=v*speed+.64*Math.cos(yaw);
      const life=rise/6.6;
      const floor=water?.012:ground(x+vx*life,z+vz*life)+.01;
      Object.assign((water?spray:clods).next(),{x:x+u*radius,y,z:z+v*radius,
        vx,vz,vy:rise,floor,born:t+.056*rand(),life,water,chip:false,
        size:(water?.009:.018)+size*(water?.038:.064),
        tint:palette[(water?4:0)+Math.floor(rand()*4)]});
    }
  }
  function cue(id,r,s){
    const t=s.time;
    if(!memory.has(r.id))memory.set(r.id,{flock:-100,last:-100,landed:false});
    const m=memory.get(r.id);
    const u=Math.sin(r.yaw),v=Math.cos(r.yaw);
    if(id==='stomp'){
      const lateral=r.foot*.45;
      strike(r.x+1.26*u+lateral*v,r.z-1.26*v+lateral*u,t,r.yaw+.095*r.foot,1,false,false,r.crown);
    }else press.pulse(r.x,r.z,t,1.36);
    if(t-m.last<.72)return;
    const b=branch(r.x,r.z);
    if(b){
      scatter(b.x,b.y,b.z,t,id==='roar'?26:16,true);m.last=t;
      if(t-m.flock>11){
        birds.flush(b.x,b.y,b.z,r,s.p,t);m.flock=t;
      }
    }
  }
  function ballistic(p,a){
    const u=a/p.life;
    temp.position.set(p.x+p.vx*a,T.MathUtils.lerp(p.y,p.floor,u)+a*(p.vy-6.6*a),p.z+p.vz*a);
    axis.set(p.vx,p.vy-13.2*a,p.vz);
    temp.quaternion.setFromUnitVectors(up,axis.normalize());
    temp.scale.set(p.chip?.52:1,p.chip?3.4:p.water?1.4+2.8*Math.abs(1-2*u):1.33,.87)
      .multiplyScalar(p.size*(1-smooth(u,.72,1)));
    lit.copy(p.tint);
  }
  function flutter(p,a){
    const k=p.angle+5*a,settle=1-smooth(a/p.life,.67,.82);
    const slide=1-Math.exp(-2.1*a);
    const height=p.high?Math.max(p.floor,p.y-2.88*a*(1-Math.exp(-a*2))+.21*Math.sin(k)*slide):
      T.MathUtils.lerp(p.y,p.floor,slide)+Math.max(0,(3.5-5*a)*a);
    temp.position.set(p.x+slide*p.vx+settle*slide*.29*Math.sin(k),height,p.z+slide*p.vz+.19*settle*slide*Math.cos(k));
    temp.rotation.set(Math.sin(k)*1.47*settle,5*Math.min(a,p.life*.72)+p.angle,Math.cos(2*k)*settle);
    temp.scale.set(.61,1,1).multiplyScalar(p.scale*(1-smooth(a/p.life,.7,1)));
    lit.setRGB(.82,.97,.49).multiplyScalar(p.brightness);
  }
  function update(s,t){
    // A short local wake follows the hunter through ground cover. Running
    // shifts more litter than crouching and pushes the fern tips farther.
    const {x,z,yaw}=s.p;
    if(s.moving&&t>=brushed&&Math.hypot(x-trailX,z-trailZ)>.37){
      trailX=x;trailZ=z;brushed=t+.086;
      const y=ground(x,z);
      if(land&&land.bank(x,z)<0)wakes[wake++%wakes.length].set(x,z,t,.26);
      else{
        press.pulse(x+.28*Math.sin(yaw),z-.28*Math.cos(yaw),t,s.crouched?.31:.66,1.82,.08);
        if(!s.crouched&&(!land||land.gap(x,z)<2.2))scatter(x,y+.028,z,t,1,false);
      }
    }
    for(const r of s.herd){
      if(r.hp||r.fall<.85)continue;
      if(!memory.has(r.id))memory.set(r.id,{flock:-100,last:-100,landed:false});
      const m=memory.get(r.id);
      if(m.landed)continue;
      m.landed=true;
      if(Math.hypot(r.x-s.p.x,r.z-s.p.z)<40){
        strike(r.x,r.z,t,r.yaw,1.8,true);
        for(const along of [-2,0,2,3.8]){
          const px=r.x+Math.sin(r.yaw)*along,pz=r.z-Math.cos(r.yaw)*along;
          press.pulse(px,pz,t,1.53,3.5,8);
          if(along===3.8)strike(px,pz,t+.12,r.yaw,1.08,true);
        }
        const b=branch(r.x,r.z);
        if(b){scatter(b.x,b.y,b.z,t,32,true);birds.flush(b.x,b.y,b.z,r,s.p,t);}
      }
    }
    press.update(t);birds.update(t);prints.update(t);
    plume.draw(t,puff);leaves.draw(t,flutter);clods.draw(t,ballistic);spray.draw(t,ballistic);
  }
  function browse(x,y,z,t){
    press.pulse(x,z,t,.36);
    scatter(x,y,z,t,6,true);
  }
  function giant(e,t,scale){
    strike(e[12],e[14],t,0,.64*scale,false,true);
  }
  function hoof(a,t){
    const side=(Math.floor(a.travel/(2.24*a.scale))%2?1:-1)*.42*a.scale;
    strike(a.x+side*Math.cos(a.yaw),a.z+side*Math.sin(a.yaw),t,a.yaw,.36*a.scale,false,true);
  }
  const bark=[0xb67c40,0x613519,0xf6c67a].map(c=>new T.Color(c));
  function miss(point,yaw,t,wood){
    const {x,y,z}=point;
    if(!wood){
      strike(x,z,t,yaw,.39,false,true);
      return land&&y<=.022&&Math.abs(x-land.river(z))<5.4?'waterHit':'dirtHit';
    }
    press.pulse(x,z,t,.6);
    scatter(x,y,z,t,5,true);
    for(let i=0;i<19;i++){
      const side=rand()*4-2,back=.35+rand()*3.2;
      const vx=side*Math.cos(yaw)-back*Math.sin(yaw),vz=side*Math.sin(yaw)+back*Math.cos(yaw);
      Object.assign(clods.next(),{x,y,z,vx,vz,vy:1+rand()*3.6,floor:ground(x+vx*.46,z+vz*.46),
        born:t,life:.48+rand()*.22,chip:true,water:false,size:.008+rand()*.018,tint:bark[i%3]});
    }
    return 'barkHit';
  }
  function skim(x,z,t){
    strike(x,z,t,Math.PI,.54,false,true);
    wakes[wake++%wakes.length].set(x,z+.72,t+.09,.43);
  }
  function prime(camera,draw){
    const pools=[spray,clods,leaves,plume];
    const sample=camera.getWorldDirection(axis).multiplyScalar(4).add(camera.position);
    const matrix=new T.Matrix4().makeTranslation(sample.x,sample.y,sample.z);
    for(const {mesh} of pools){
      mesh.count=1;mesh.visible=true;mesh.setMatrixAt(0,matrix);
    }
    draw();
    for(const {mesh} of pools){mesh.count=0;mesh.visible=false;}
  }
  return {cue,miss,update,reset,browse,hoof,giant,skim,prime,tracksAhead:prints.ahead};
}
