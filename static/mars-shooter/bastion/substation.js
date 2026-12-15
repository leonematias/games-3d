import * as T from 'three';
import {assembly,finish,paint,stencil} from '../finish.js';
import {pivot} from './walkers.js';

const V=T.Vector3,{sin,cos,PI}=Math;
const {seal,iron,plate,coal,gold,rust}=paint;
const live=new T.Color(.16,2.35,4),warning=new T.Color(4,.53,.07);
const gate=new V(0,10,29);
export const home=new V(0,0,10);

// Each leg pivots at the thorax and again at the spike. The feeding tubes
// stay fixed to the third coil while the upper body heaves.
function harvester(parent,m){
  const root=pivot(parent,-12,0,-138),body=pivot(root,0,5.6),legs=[];
  const shell=0x241f2a,edge=0x503238,fire=0xff510a;
  const a=assembly(m,2);
  a.shell(shell,0,0,0,3.45,2.5,3.65);
  a.shell(edge,0,-.47,2.84,2.77,2.29,1.77);
  for(let j=0;j<5;j++){
    a.shell(j%2?shell:edge,0,1.12-j*.13,3.08-j*.92,3.33,.97,1.26,undefined,[-.28,0,0]);
    for(const d of [-1,1]){
      a.shell(shell,d*2.54,.31,2.56-j*1.04,1.21,2.12,1,undefined,[-.48,0,d*.58]);
      a.add(new T.ConeGeometry(.53,3.85,7),edge,d*3.39,2.26,1.94-j*1.08,[-.45,0,-d*.58]);
      a.shell(fire,d*(.5+j*.33),-.32+j*.14,4.58-.093*j,.185,.157,.21,m.lit);
    }
  }
  for(const d of [-1,1]){
    const fang=new T.CatmullRomCurve3([new V(d*2,0,3),new V(d*2.64,-1,4),new V(d*1.94,-2.91,4.82),new V(d*.39,-2,5.62)]);
    a.add(new T.TubeGeometry(fang,14,.47,8),0xb56632,0,0,0);
    for(let i=0;i<5;i++)a.add(new T.ConeGeometry(.22,1.2,6),0xffd282,d*(.29+i*.29),-2,4.12,[2.73,0,-d*.32]);
    const feed=new T.CatmullRomCurve3([new V(3*d,0,-1),new V(d*4,-3,-4),new V(d*2,-4,-6.7),new V(0,-1.66,-5)]);
    a.add(new T.TubeGeometry(feed,19,.32,9),edge,0,0,0);
    for(let j=0;j<9;j++){
      const q=feed.getPoint(j/9);a.shell(fire,q.x,q.y,q.z,.336,.34,.33,m.lit);
    }
  }
  body.add(a.done());
  const sac=pivot(body,-2,.39,-3.24),b=assembly(m);
  b.shell(fire,0,0,0,2.6,2.54,3.17,m.lit);
  for(let i=-2;i<=2;i++){
    b.add(new T.TorusGeometry(2.6-i*i*.188,.194,7,20),shell,0,0,i*1.11,[0,-.2,0]);
    for(let j=0;j<6;j++){
      const theta=j*PI/3;
      b.shell(0xffbd37,sin(theta)*(2.54-i*i*.16),cos(theta)*(2.54-i*i*.16),i*1.08,.41,.5,.55,m.lit);
    }
  }
  b.shell(shell,0,2.12,0,2.12,.85,2.56);
  sac.add(b.done());
  const upper=assembly(m),lower=assembly(m);
  upper.shell(shell,2.29,1.29,0,3.22,.84,.96,undefined,[0,0,.49]);
  upper.shell(edge,4.94,2.68,0,1.23,1.22,1.06);
  upper.add(new T.ConeGeometry(.71,3.61,8),shell,5.45,4.11,0,[0,0,-.38]);
  lower.add(new T.CylinderGeometry(.086,.95,8.82,9),shell,1.28,-4.14,0,[0,0,-2.84]);
  for(let i=0;i<5;i++)lower.add(new T.ConeGeometry(.44,1.8,6),edge,1+i*.337,-1-i*1.14,0,[0,0,-1.97]);
  const thigh=upper.done(),claw=lower.done();
  for(const d of [-1,1])for(let j=-1;j<=1;j++){
    const hip=pivot(root,d*1.6,5.6,j*1.72),knee=pivot(hip,4.94,2.68,0);
    hip.scale.x=d;hip.add(thigh.clone());knee.add(claw.clone());legs.push({hip,knee,j,d});
  }
  root.visible=false;
  return {root,type:'boss',span:18,active:true,index:-5,harvester:true,aimPoint:()=>sac.getWorldPosition(new V()),
    move(t){
      body.position.y=5.6+.32*sin(t*3.7);body.rotation.x=.068*sin(t*3);
      sac.scale.setScalar(1+.061*sin(t*8));
      for(const {hip,knee,j,d} of legs){
        const lift=Math.max(0,sin(t*3.7+j*2.1+d*2));
        hip.rotation.y=-d*j*.72+.18*lift;hip.rotation.z=.26*lift;knee.rotation.z=-.49*lift;
      }
    }};
}

export function substation(g,film,field){
  const root=pivot(field.scene),m=finish(g.environment),a=assembly(m,4);
  const beast=harvester(root,m),doors=[],lamps=[];
  const sand=film.soil.clone();sand.repeat.set(21,54);sand.needsUpdate=true;
  const soil=new T.Mesh(new T.PlaneGeometry(190,490,1,160),new T.MeshStandardMaterial({
    map:sand,color:0xb67854,bumpMap:sand,bumpScale:.23,roughness:.94}));
  soil.rotation.x=-PI/2;soil.position.set(0,-.024,-139);soil.receiveShadow=true;root.add(soil);
  const height=z=>9*T.MathUtils.smoothstep(-z,223,276);
  const terrain=soil.geometry.attributes.position;
  for(let i=0;i<terrain.count;i++)terrain.setZ(i,height(soil.position.z-terrain.getY(i)));
  soil.geometry.computeVertexNormals();
  // Layered basalt, angled strata and loose talus leave a broad lane for strafing.
  const rnd=()=>T.MathUtils.seededRandom();
  for(const d of [-1,1]){
    for(let i=0;i<70;i++){
      const z=65-i*5.9,h=6+9*rnd()+9*(1+sin(i*.55)),x=d*(42+rnd()*9);
      for(let j=0;j<3;j++){
        const rock=new T.CylinderGeometry(4+rnd()*3,9,h*(1+j*.32),6,1);
        a.add(rock,j===0?0x773e33:0x583135,x+d*11*j,h*(.36+j*.105),z,[.09,rnd(),d*(rnd()-.5)*.48],m.fabric);
      }
      for(let j=0;j<6;j++){
        const k=rnd()**3*4+.25;
        a.add(new T.DodecahedronGeometry(k),0x8b5039,d*(31+rnd()*7),0,z+rnd()*7,[rnd(),rnd(),rnd()],m.fabric);
      }
    }
    for(let i=0;i<400;i++){
      const k=.056+.35*rnd()**4;
      a.add(new T.IcosahedronGeometry(k),0x744438,d*rnd()*32,0,30-300*rnd(),[rnd(),rnd(),rnd()],m.fabric);
    }
    // Gate, sliding leaves, transverse bridge and armored floodlight bunkers.
    a.box(coal,d*29,5,32,37,10,7);
    for(let j=0;j<6;j++){
      const x=d*(11+j*5.4);
      a.box(iron,x,6,28,4.88,11.8,2,.17);
      a.box(rust,x,3,27,1,8,2,0,[-.28,0,0]);
      a.box(coal,x,9,26.81,3.7,1.7,1);
      for(let k=-1;k<=1;k++)lamps.push(new V(x+k,9,26.25));
    }
    const leaf=assembly(m,3);
    leaf.box(iron,0,4.5,0,10.5,9,1);
    for(let j=-2;j<=2;j++){
      leaf.box(coal,j*2,4.5,0,1.76,8.7,1.18,.08);
      leaf.box(plate,j*2,4.5,0,1.57,7.8,1.25,.1);
      leaf.box(gold,j*2,1.8,0,1.42,.56,1.29,0,[0,0,-d*.36]);
    }
    leaf.stripe(0xff561e,-5.08*d,4.5,0,.17,8.85,1.37);
    const panel=leaf.done();panel.position.set(5.25*d,0,30);root.add(panel);doors.push(panel);
    for(let j=0;j<3;j++){
      const x=d*(13+j*3);
      a.drum(iron,x,7,35,1.49,14,'y');
      for(const y of [4,10,13])a.drum(rust,x,y,35,1.58,.48,'y');
    }
  }
  a.box(coal,0,10.1,30,23,2.22,5);
  a.box(iron,0,2,41,64,4,9);
  a.box(coal,0,4.09,36.56,62,.25,.35);
  stencil(root,'BASTION    /    04',12,1.51,0,10.1,27.45,[0,PI,0]);
  // The service yard is visible straight through the open gate.
  for(let i=0;i<13;i++){
    const x=(i-6)*4;
    a.box(i%3?coal:iron,x,6,55,3.92,11+4*sin(i*5),6);
    a.box(rust,x,6,51,.62,12,1.89);
    a.stripe(0xff8932,x,7,49.96,.22,3,.15);
    a.box(plate,x,4.6,36.84,3.86,1,.61);
  }
  for(const x of [-8,8]){
    a.drum(coal,x,12,52,.35,21,'y');
    a.stripe(0xff4f15,x,22.7,52,.38,.54,.38);
  }
  // Generator hall, radiator banks and the induction coils.
  a.box(coal,0,4,-217,31,8,9);
  for(const d of [-1,1])for(let i=0;i<4;i++){
    const x=d*(5+i*3.4);
    a.drum(iron,x,5,-212,1.43,10+i%2*3,'y');
    for(let j=0;j<8;j++)a.drum(j%3?coal:rust,x,2+j,-212,1.61,.43,'y');
  }
  stencil(root,'07',4,2.5,0,6,-212.44);
  let prev=gate;
  const nodes=[[-4,-23],[14,-82],[-12,-143],[0,-206]].map(([x,z],i)=>{
    const pole=assembly(m,2),pos=new V(x,0,z),core=new V(x,4,z);
    pole.drum(coal,0,1,0,2.25,2,'y',10,1.63);
    pole.drum(iron,0,6,0,1.11,10,'y',10,.69);
    for(let j=0;j<9;j++)pole.drum(j%2?coal:gold,0,2+j*.54,0,1.51,.31,'y');
    for(const d of [-1,1]){
      pole.box(iron,1.4*d,5,-.87,.57,10.5,.64,0,[0,0,d*.19]);
      pole.box(gold,d*2.3,9.86,0,.39,2.32,.39);
      for(let k=0;k<5;k++)pole.drum(seal,2.3*d,9.4+k*.33,0,.46,.2,'y');
    }
    pole.box(rust,0,9,0,5.92,.72,1.18);
    const tower=pole.done();tower.position.copy(pos);root.add(tower);
    stencil(tower,'0'+(i===3?7:i+1),1.63,.92,0,1,2.12);
    const end=new V(x,10.81,z),cables=[];
    for(const d of [-1,1]){
      const cable=Array.from({length:15},(_,k)=>{
        const q=prev.clone().lerp(end,k/14);q.x+=d*2.3;q.y-=sin(k*PI/14)*2.42;return q;
      });
      cables.push(cable);
      a.add(new T.TubeGeometry(new T.CatmullRomCurve3(cable),28,.084,6),seal,0,0,0);
    }
    prev=end;
    return {pos,core,tower,cables,charge:0,broken:false};
  });
  const scenery=a.done();scenery.traverse(o=>o.castShadow=false);root.add(scenery);
  const wrecks=[];
  for(let i=0;i<15;i++){
    const cab=field.obstacles[0].clone(),d=i%2?1:-1;
    cab.position.set(d*(20+rnd()*10),.15,9-i*16);cab.rotation.set(-.24,i*2,.48*d);
    root.add(cab);wrecks.push(cab.position);
    if(i%4===1){
      const wreck=assembly(m);
      wreck.box(iron,0,1.75,0,4.7,3.24,3.81,.39);
      wreck.box(seal,0,2.14,1.23,3.45,1.88,2.19,.34);
      for(const s of [-1,1]){
        wreck.box(rust,s*2.5,2.67,0,1.89,2.2,2.54,.25);
        wreck.drum(iron,s*2.58,.9,1,.81,3.68);
        wreck.drum(coal,s*1.46,.88,-2.7,.83,3.84);
        wreck.box(iron,s*1.65,.94,-4.5,1.41,1.74,2.74,.19,[0,s*.5,0]);
      }
      const w=wreck.done();w.position.copy(cab.position);w.position.z-=7;w.rotation.set(-.47,i,.37);root.add(w);
    }
  }
  function show(on){
    root.visible=on;field.interior.visible=!on;field.scene.fog.density=on?.0074:.014;
    field.key.position.set(-15,23,-47);field.key.target.position.setScalar(0);
  }
  function draw(t,p,open,power,front=Infinity){
    const {key,rod,smoke}=field;
    key.target.position.copy(p);key.position.copy(p).add(new V(-15,23,-47));
    doors.forEach((o,j)=>o.position.x=(j?1:-1)*(5.25+10.5*open));
    for(const v of lamps){
      if(power||sin(t*6)>0)rod(v,v.clone().add(new V(0,.57,0)),.28,power?live:warning);
    }
    for(const [i,n] of nodes.entries()){
      n.tower.rotation.x=n.broken?1.49:0;
      if(n.broken){smoke(n.pos,t,3,0x241e22);continue;}
      const on=n.charge>=1&&!n.off;
      for(let j=0;j<8;j++){
        const q=n.core.clone().setY(2.24+j*.54);
        rod(q,q.clone().setY(q.y+.19),1.38,!n.off&&j<8*n.charge?live:warning);
      }
      if(!on&&Math.sin(t*8+i*4)>.56)field.arc(n.core,n.core.clone().add(new V(2*sin(t*9),-3.8,2)),.61,t);
      if(on)for(const cable of n.cables)for(let j=1;j<cable.length;j++){
        const q=cable[j];
        if(q.z<=front)rod(cable[j-1],q,Math.abs(q.z-front)<8?.35:.103,live);
      }
    }
    for(const [i,v] of wrecks.entries())if(i%3===1)smoke(v,t+i,3.8,0x301f22);
    for(let i=0;i<14;i++)smoke(new V(21*sin(t*.27+i*69),.1,12-i*19),t*.12+i,3,0xc78152,3);
  }
  show(false);
  return {nodes,beast,draw,show,height};
}
