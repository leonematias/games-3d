import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {distance,gear,historySize} from './fieldcraft.js';
import {tracks} from './tracks.js';
import {flame} from './crossbow.js';

const v=(...xyz)=>new T.Vector3(...xyz),up=v(0,1,0);
const wood=0x704321,bark=0x493022,cut=0xedc280,vine=0x9e9c46,bone=0xecd8b4;
const earth=0x2d1b10;
// One vertex-coloured batch per rigid assembly. The frame, bindings and
// sharpened stakes share their geometry across previews and placements.
function shape(type){
  const parts=[];
  function add(g,color){
    const c=new T.Color(color),cols=[];
    const mesh=g.index?g.toNonIndexed():g;
    for(let i=0;i<mesh.attributes.position.count;i++){
      const a=.91+.09*Math.cos(i*.7);
      cols.push(a*c.r,a*c.g,a*c.b);
    }
    mesh.setAttribute('color',new T.Float32BufferAttribute(cols,3));
    const pos=mesh.attributes.position,uv=mesh.attributes.uv;
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
      uv.setXY(i,x*.69+z*.39,y*.23+z*.22);
    }
    parts.push(mesh);
  }
  function rod(a,b,r,c=wood,end=r){
    const axis=v(...b).sub(v(...a)),m=v(...a).lerp(v(...b),.5);
    const g=new T.CylinderGeometry(end,r,axis.length(),8);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,axis.normalize()));
    add(g.translate(...m.toArray()),c);
  }
  function lump(x,y,z,w,h,d,c){
    add(new T.IcosahedronGeometry(1,1).scale(w,h,d).translate(x,y,z),c);
  }
  function stake(x,y,z,h,lean,r){
    rod([x,y,z],[x,y+h,z+lean],r,wood,r*.87);
    rod([x,y+h,z+lean],[x,y+h+.32,z+lean*1.27],r*.92,cut,.004);
    for(let i=0;i<3;i++)rod([x,y+h-.14+i*.04,z+lean*.89],[x,y+h-.11+i*.04,z+lean*.89],r*1.06,vine);
  }
  if(type===0||type==='carcass'){
    const scale=type===0?1:2.15;
    lump(0,.115,0,.44,.19,.26,0x571910);
    for(let i=-2;i<=2;i++){
      const y=.21-.018*i*i;
      lump(i*.12,y,0,.146,.16,.237,i%2?0x792117:0x992f26);
      for(const sign of [-1,1]){
        rod([i*.12,y,sign*.22],[i*.12,y+.16,sign*.17],.021,bone);
        rod([i*.12,y+.16,sign*.17],[i*.12,y+.21,sign*.065],.021,bone,.012);
      }
    }
    rod([.29,.13,0],[.6,.2,.03],.044,bone);lump(.6,.2,.03,.07,.074,.087,bone);
    if(type==='carcass'){
      for(let i=0;i<7;i++){
        const x=(i-3)*.126;
        rod([x,.29,.006],[x+.114,.31,.03],.045,bone,.037);
        rod([x,.31,.017],[x-.023,.44+.043*Math.cos(i),.016],.021,bone,.01);
      }
      for(const sign of [-1,1]){
        rod([-.24,.14,sign*.1],[-.53,.05,sign*.45],.074,0x68322b,.038);
        rod([-.53,.05,sign*.45],[-.88,.05,sign*.53],.035,bone,.016);
      }
    }
    for(const g of parts)g.scale(scale,scale,scale);
  }else if(type==='branch'){
    rod([-.84,-.04,.32],[.6,.32,-.21],.162,bark,.111);
    for(let i=0;i<7;i++)rod([.52,.29,-.21],[.73+i*.032,.23+i*.034,-.27],.053,cut,.003);
    rod([-.5,.1,.18],[-.21,.68,-.51],.061,wood,.02);
    for(let i=0;i<6;i++)lump(-.24+.091*i,.55+.022*i,-.45,.16,.036,.11,0x769532);
  }else if(type==='dung'){
    for(let i=0;i<13;i++)lump(.43*Math.sin(i*2.4),.08+i*.01,.26*Math.cos(i*2.4),.24,.16,.23,i%2?0x554225:0x312115);
  }else if(type===1){
    lump(0,.006,0,1.57,.053,1.46,earth);
    for(let j=-2;j<=2;j++)for(let k=-2;k<=2;k++){
      if(j*j+k*k>6)continue;
      const x=j*.53,z=k*.53;
      rod([x,-.1,z],[x,.26,z],.083,wood);
      rod([x,.26,z],[x,.57+.09*Math.cos(j+k),z-.1],.081,cut,.004);
    }
    for(let j=0;j<23;j++){
      const a=j*6.283/23;
      lump(1.49*Math.sin(a),.04,1.4*Math.cos(a),.235,.136,.23,j%2?0x6d492b:0x463424);
    }
  }else if(type===2||type===6){
    for(const i of [-1,1])stake(i*1.34,-.13,0,.85,0,.074);
    for(const y of [.32,.54])rod([-1.36,y,0],[1.36,y,0],.021,vine);
    for(let i=-3;i<=3;i++){
      const x=i*.27;
      rod([x,.57,0],[x+.048,.34,0],.022,0xc59a59);
      if(type===6){
        rod([x,.52,0],[x+.04,.16,.06],.036,bone);
        lump(x+.04,.16,.06,.07,.073,.055,bone);
      }
    }
  }else if(type===3){
    for(const i of [-1,1]){
      for(const j of [-1,1])rod([1.57*i,-.23,j*.98],[1.57*i,4.55,0],.12,bark,.085);
      rod([1.57*i,4.16,0],[1.57*i,4.55,0],.152,vine);
    }
    rod([-1.89,4.33,0],[1.89,4.33,0],.14,wood);
  }else if(type==='log'){
    for(const x of [-.96,.96]){
      rod([x,0,0],[x,-2.42,0],.035,vine);
      rod([x-.1,-2.42,0],[x+.1,-2.42,0],.34,vine);
    }
    rod([-1.37,-2.42,0],[1.37,-2.42,0],.32,wood);
    for(const i of [-1,1])rod([1.37*i,-2.42,0],[1.39*i,-2.42,0],.30,cut);
  }else if(type===4){
    for(let i=-4;i<=4;i++)stake(i*.35,-.23,0,1.61+.19*Math.sin(i*2),-.43,.145);
    for(const h of [.53,1.1])rod([-1.68,h,-.03],[1.68,h,-.03],.09,bark);
  }else if(type===5){
    for(let i=-3;i<=3;i++){
      const x=i*.37;
      rod([x,-.05,-.46],[x,.31,.46],.115,bark);
      rod([x,-.05,.46],[x,.31,-.46],.115,wood);
      lump(x,.28,0,.2,.17,.245,0xb74917);
      rod([x-.06,.32,0],[x+.06,.32,0],.183,0xff9c35);
    }
  }
  return mergeGeometries(parts);
}

export function snares(scene,forest,signs){
  const {uniforms,ground}=forest;
  const staticMarks=signs.filter(a=>a.kind==='print');
  const impressions=tracks(scene,ground,uniforms,staticMarks.length+historySize);
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.79});
  // Reuse the valley bark detail for grain and dirt on the bindings.
  mat.onBeforeCompile=shader=>{
    shader.uniforms.grain={value:forest.bark};
    shader.vertexShader='varying vec2 grainUV;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n grainUV=uv;');
    shader.fragmentShader='uniform sampler2D grain; varying vec2 grainUV;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>', `
        #include <color_fragment>
        float fibre=texture2D(grain,grainUV).r;
        diffuseColor.rgb*=clamp(.28+fibre*3.6,.28,1.21);
      `);
  };
  const ghost=new T.MeshBasicMaterial({transparent:true,opacity:.57,depthWrite:false});
  const ring=new T.Mesh(new T.RingGeometry(.96,1,60),ghost);
  ring.rotation.x=-Math.PI/2;scene.add(ring);
  const shapes=new Map();
  function part(type){
    if(!shapes.has(type))shapes.set(type,shape(type));
    const m=new T.Mesh(shapes.get(type),mat);
    m.receiveShadow=true;
    if(type===3){
      const log=part('log');log.position.y=4.33;log.rotation.x=1.07;m.add(log);
    }
    return m;
  }
  const sites=signs.filter(a=>a.kind!=='print').map(a=>{
    const m=part(a.kind);scene.add(m);m.position.set(a.x,ground(a.x,a.z),a.z);
    m.rotation.y=-a.yaw;forest.applyLight(m);return {m,a};
  });
  const drops=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshPhongMaterial({color:0xb41008}),4*historySize);
  const flies=new T.InstancedMesh(new T.IcosahedronGeometry(.016,0),new T.MeshBasicMaterial({color:0x241713}),48);
  flies.frustumCulled=drops.frustumCulled=false;scene.add(drops,flies);
  const fire=Array.from({length:5},()=>flame());
  const temp=new T.Object3D(),models=new Map(),previews=gear.map((g,i)=>{
    const m=part(i);m.traverse(n=>n.material=ghost);scene.add(m);return m;
  });
  let current,slot,seen,discovered;
  function reset(f){
    current=f;seen=-Infinity;slot=0;impressions.reset();
    discovered=f.discovered?.size;
    staticMarks.forEach(({x,z,yaw,crown},i)=>{
      if(!f.discovered||f.discovered.has(crown))impressions.mark(x,z,yaw,-500,i,crown);
    });
  }
  function evidence(f,p,t){
    if(current!==f||discovered!==f.discovered?.size)reset(f);
    let n=0,count=0;
    for(const {m,a} of sites){
      m.visible=distance(a,p)<32;
      if(!m.visible||a.kind!=='carcass')continue;
      m.scale.y=a.ready>t?.52:1;
      for(let i=0;i<16;i++){
        temp.position.set(a.x+.59*Math.sin(t*3+i*7),m.position.y+.78+.25*Math.cos(5*t+i),a.z+.45*Math.cos(i*8+t*2));
        temp.scale.setScalar(1);temp.updateMatrix();flies.setMatrixAt(n++,temp.matrix);
      }
    }
    let latest=seen,near=staticMarks.some(a=>distance(a,p)<27);
    for(const a of f.trail){
      if(a.kind==='print'&&a.t>seen){
        impressions.mark(a.x,a.z,a.yaw,a.t,staticMarks.length+slot++%historySize,a.crown);latest=a.t;
      }
      if(t-a.t>=60||distance(a,p)>27)continue;
      near=true;
      if(!a.blood||distance(a,p)>19)continue;
      for(let i=0;i<4;i++){
        const x=a.x+.49*Math.sin(i*7+a.t),z=a.z+.42*Math.cos(i*3+a.t);
        temp.position.set(x,ground(x,z)+.014,z);temp.scale.set(.17/(i+1),.019,.21/(i+1));
        temp.updateMatrix();drops.setMatrixAt(count++,temp.matrix);
      }
    }
    seen=latest;impressions.update(t,near);
    for(const [m,num] of [[drops,count],[flies,n]]){
      m.visible=num>0;m.count=num;if(num)m.instanceMatrix.needsUpdate=true;
    }
  }
  return s=>{
    const f=s.field,t=s.time;
    evidence(f,s.p,t);
    const preview=f.preview||f.building;
    ring.visible=!!preview;
    for(const m of previews)m.visible=false;
    if(preview){
      const {x,z,yaw,type,start,issue}=preview,g=gear[type],m=previews[type];
      m.visible=true;m.position.set(x,ground(x,z)+.048,z);m.rotation.y=-yaw;
      ghost.color.set(issue?0xfd5332:0xffdd85);
      m.scale.y=start!==undefined?.14+.86*(t-start)/g.build:1;
      ring.position.copy(m.position);ring.scale.setScalar(g.radius+.14);
    }
    for(const [a,m] of models)if(!f.placed.includes(a)){scene.remove(m);models.delete(a);}
    for(const a of f.placed){
      let m=models.get(a);
      if(!m){
        m=part(a.type);models.set(a,m);scene.add(m);forest.applyLight(m);
        m.position.set(a.x,ground(a.x,a.z),a.z);m.rotation.y=-a.yaw;
        if(a.type===5)for(let i=-2;i<=2;i++){
          const plume=fire[i+2].clone();plume.position.set(i*.53,.84,0);plume.visible=false;m.add(plume);
        }
      }
      m.visible=distance(a,s.p)<39;
      if(!m.visible||!a.spent)continue;
      const age=t-a.spent;
      if(a.type===3)m.children[0].rotation.x=1.07*Math.cos(age*6.2)*Math.exp(-age*1.3);
      else if(a.type===5)for(const [i,plume] of m.children.entries()){
        plume.visible=age<5;plume.scale.setScalar((12+2*Math.sin(t*7+i))*Math.min(1,age*8,Math.max(0,5-age)));
        plume.material.uniforms.clock.value=t+i*.5;
      }
      else if(a.type===4)m.rotation.x=Math.min(1,age/4.2)*1.47;
      else if(a.type!==1)m.scale.y=Math.max(.025,1-age*3);
      if(age>6)m.position.y=ground(a.x,a.z)-(age-6)*5;
    }
  };
}
