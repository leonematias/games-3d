import * as T from 'three';
import {fauna} from '../rift-hunt/fauna.js';
import {parasaurolophus} from '../rift-hunt/parasaurolophus.js';
import {diplodocus} from '../rift-hunt/diplodocus.js';
import {migration,graze,avoidHerd} from '../rift-hunt/migration.js';
import {contacts} from '../rift-hunt/footing.js';
import {flight} from '../rift-hunt/flight.js';
import {dragonflies} from '../rift-hunt/insects.js';
import {habitats,margin} from './habitats.js';
import {field} from './light.js';

const {sin,cos,hypot,PI}=Math;
const smooth=T.MathUtils.smoothstep;
const [pool,nest,meadow,hollow]=habitats;

// Keep the skin and scale shaders from Rift Hunt. Sample the same shifting
// canopy as the leaves, after the vertex has been posed by the skeleton.
function lighting(scene,uniforms){
  const sun=new T.DirectionalLight(0xffe2b3,4.6);
  sun.position.set(uniforms.slope.value.x,1,uniforms.slope.value.y);
  scene.add(sun,new T.HemisphereLight(0xe3faff,0x95815d,2.14));
  const patched=new WeakSet();
  return root=>root.traverse(node=>{
    const mat=node.material;
    if(!mat?.isMeshStandardMaterial||patched.has(mat))return;
    patched.add(mat);
    const prepare=mat.onBeforeCompile,key=mat.customProgramCacheKey();
    mat.customProgramCacheKey=()=>key+'-rainforest';
    mat.onBeforeCompile=(shader,renderer)=>{
      prepare.call(mat,shader,renderer);
      Object.assign(shader.uniforms,uniforms);
      shader.vertexShader='varying vec3 site;\n'+shader.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\nsite=(modelMatrix*vec4(transformed,1.)).xyz;');
      shader.fragmentShader=field+'varying vec3 site;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',
        'outgoingLight=film(haze(outgoingLight*(.39+.8*lightAt(site,breeze(site))),site));\n#include <opaque_fragment>');
    };
  });
}

// A pause at either end of a feeding run. Integrate distance along the
// ellipse so the feet keep their stride as the animals turn and slow.
function wander(a,t,cx,cz,w,d){
  const phase=t%16;
  const v=Math.max(0,phase-6);
  const u=PI*(Math.floor(t/16)+(v-sin(v*PI/5)*5/PI)/10);
  const x=cx+w*sin(u),z=cz-d*cos(u);
  a.travel+=hypot(x-(a.x??x),z-(a.z??z));
  a.x=x;a.z=z;
  a.yaw=Math.atan2(w*cos(u),-d*sin(u));
  a.speed=hypot(w*cos(u),d*sin(u))*PI*(1-cos(v*PI/5))/10;
  a.mode=a.speed>.05?'return':'graze';
  return phase;
}

function mosquitoes(scene,ground){
  const vertices=new T.BufferAttribute(new Float32Array(22*3),3);
  const geometry=new T.BufferGeometry().setAttribute('position',vertices);
  const cloud=new T.Points(geometry,new T.PointsMaterial({
    color:0x221e11,size:.012,transparent:true,opacity:.7,depthWrite:false
  }));
  cloud.frustumCulled=false;scene.add(cloud);
  return (t,p)=>{
    const x=Math.round(p.x/10)*10,z=Math.round(p.z/10)*10;
    cloud.position.set(x,ground(x,z)+1.53,z);
    for(let i=0;i<vertices.count;i++){
      const a=t*(1.51+i*.066)+i*3.8;
      vertices.setXYZ(i,1.38*sin(a)+.12*sin(7*a),.43*cos(a*2.1)+.07*sin(11*a),1.67*cos(a*1.37));
    }
    vertices.needsUpdate=true;
    return hypot(p.x-x,p.z-z)<2.6;
  };
}

export async function wildlife(scene,forest){
  const {ground,uniforms}=forest;
  const birds=flight(scene,uniforms.clock),buzz=mosquitoes(scene,ground);
  const insects=dragonflies(scene,Math.random,{ground,gap:(x,z)=>-margin(x,z)});
  const contact=contacts(scene,ground);
  const state={time:0,p:{},flyovers:false,nest,fauna:[],grazers:[]};
  const visitors=[];
  function animal(kind,habitat,scale,radius,step,height){
    const set=habitat===pool?state.grazers:state.fauna;
    const a={kind,habitat,id:set.length,scale,radius,step,height,at:0,travel:0,hop:0,pain:0,speed:0};
    set.push(a);
    if(habitat)visitors.push(a);
    return a;
  }
  const crest=animal('crest',pool,.91,1.12,1.1,1.56);
  Object.assign(crest,{home:{x:0,z:-7.4},rest:PI/2,rank:1});
  const adult=animal('trike',nest,1,1.34,1.64,1.28);
  const calf=animal('calf',nest,.48,.65,.81,.64);
  const club=animal('club',hollow,1,1.13,1.19,.97);
  const fliers=[1.18,.85,.94].map(scale=>animal('flier',null,scale,0,0,0));
  const herd=migration({pasture:true}).slice(0,2);
  for(const [i,a] of herd.entries()){
    Object.assign(a,{habitat:meadow,scale:i?.91:1.24,height:i?1.57:2.1});
    visitors.push(a);
  }
  let audio,birdsAt=0,buzzAt=4;
  function cue(name,a,gain){
    if(!audio)return;
    const {x,z,yaw}=state.p,dx=a.x-x,dz=a.z-z,d=hypot(dx,dz);
    if(d<32)audio[name]((dx*cos(yaw)+dz*sin(yaw))/(1+d),gain*6/(6+d));
  }
  function scatter(x,y,z,t){
    if(t<birdsAt||hypot(x-state.p.x,z-state.p.z)>16)return;
    birds.flush(x,y,z,state.p,state.p,t);
    cue('rustle',{x,z},.7);birdsAt=t+9;
  }
  const world={ground,applyLight:lighting(scene,uniforms),herdRange:31,
    hideTexture:new T.TextureLoader().loadAsync('/games-3d/static/rift-hunt/hide.jpg'),
    reactions:{browse:scatter,giant:(foot,t)=>scatter(foot[12],2.8,foot[14],t)}};
  const [animate,feed,browse]=await Promise.all([
    fauna(scene,world,state),parasaurolophus(scene,world),diplodocus(scene,world,herd)
  ]);
  const steps={herdStep:a=>cue('stomp',a,.46)};
  function update(t,x,z,yaw,sound){
    const last=state.time;
    state.time=t;audio=sound;Object.assign(state.p,{x,z,yaw});
    const phase=wander(crest,t,0,-6.1,2.75,1.3);
    crest.feed=smooth(phase,.2,1.6)*(1-smooth(phase,3,4.3));
    const call=phase>4.4&&phase<5.9;
    if(call&&!crest.call)cue('trumpet',crest,.49);
    crest.call=call?smooth(phase,4.4,4.8)*(1-smooth(phase,5.4,5.9)):0;
    wander(adult,t+3,nest.x,nest.z,4.7,3.9);
    wander(calf,t+1,nest.x,nest.z,2.75,2.41);
    wander(club,t+8,hollow.x,hollow.z,3.48,2.72);
    for(const a of [adult,calf,club]){
      const step=Math.floor(a.travel/a.step);
      if(step!==a.foot&&a.foot!==undefined)cue('stomp',a,.24*a.scale);
      a.foot=step;
    }
    graze(herd,t*1.55);
    for(const a of herd){
      a.x=meadow.x+(a.x+85)*.52;a.z=meadow.z+(a.z-60)*.52;a.travel*=.52;
    }
    // A long figure eight with a low, staggered pass over the water.
    for(const [i,a] of fliers.entries()){
      const u=.17*(t-3.5-i*.61);
      a.x=33*sin(u);a.z=-2+17*sin(2*u)+i*.68;
      a.yaw=Math.atan2(33*cos(u),-34*cos(2*u));
      a.height=3.78+i*.87+14*smooth(hypot(a.x,a.z+2),3,21);
      if(i===0&&t>last&&Math.floor(u/PI)>Math.floor((u-.17*(t-last))/PI))cue('screech',a,.43);
    }
    animate(state);feed(state);
    contact.begin();browse(state,steps,contact);contact.end();
    for(const h of habitats){
      const d=hypot(h.x-x,h.z-z);
      if(d<h.r+1.8&&!h.near)scatter(h.x-2,3.3,h.z,t);
      h.near=d<h.r+2;
    }
    birds.update(t);
    insects(t,state.p,{});
    if(buzz(t,state.p)&&t>buzzAt&&audio){audio.mosquito();buzzAt=t+17+Math.random()*11;}
  }
  // A moving adult can approach a stationary visitor. Resolve overlaps
  // every frame so even a stopped camera stays outside its body.
  function separate(p){
    avoidHerd(p,herd,[]);
    for(const a of [adult,calf,club,crest]){
      const dx=p.x-a.x,dz=p.z-a.z,r=a.radius+.55,d=hypot(dx,dz);
      if(d<r){p.x=a.x+r*(d?dx/d:1);p.z=a.z+r*(d?dz/d:0);}
    }
  }
  return {visitors,update,separate};
}
