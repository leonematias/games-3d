import * as T from 'three';
import {berth,docks} from './world.js';
import {wrap} from './flight.js';
import {lowHull} from './traffic-fleet.js';

const {clamp,damp,smoothstep}=T.MathUtils;
const v=(x,y,z)=>new T.Vector3(x,y,z);
const hub=docks.length;
const nodes=docks.map(p=>v(p.x,p.y+5,p.z-p.sign*102));
nodes.push(v(0,216,-450));
// Intermediate points carry the long climb around the north of the city.
// Through traffic uses the same junctions as passengers, clear of each apron.
const links=[
  [0,hub],[hub,1],[1,4],[4,2,[-1280,123,-1030]],[2,3,[-1290,71,-390]],
  [3,11,[-1090,94,-223],[-1210,66,111]],[11,9],[9,12,[-267,167,135],[-272,198,-85]],[12,0],
  [1,7,[162,92,-841],[178,137,-1050],[-224,202,-1390],[-87,306,-1625],[193,401,-1572]],
  [7,6,[855,452,-1390],[1120,410,-1120]],[6,5,[1260,389,-801],[1230,355,-529]],[5,8],
  [8,10,[1015,169,26]],[10,0,[780,186,361],[348,282,175]],
  [3,13],[13,hub],[hub,8],[12,13], [4,13,[-778,233,-851],[-769,268,-506]]
];
const curve=pts=>{const c=new T.CatmullRomCurve3(pts);c.arcLengthDivisions=600;return c;};
const roads=nodes.map(()=>[]);
export const streets=links.map(([a,b,...extra])=>{
  const pts=[...extra.map(p=>v(...p))];
  const path=curve([nodes[a],...pts,nodes[b]]),length=path.getLength();
  roads[a].push({b,pts,length});roads[b].push({b:a,pts:pts.slice().reverse(),length});
  return path;
});
export function directions(from,to){
  const queue=[{i:from,length:0,points:[nodes[from]],via:[from]}],seen=new Set();
  while(queue.length){
    queue.sort((a,b)=>a.length-b.length);
    const r=queue.shift();
    if(r.i===to)return r;
    if(seen.has(r.i))continue;
    seen.add(r.i);
    for(const {b,pts,length} of roads[r.i])if(!seen.has(b))
      queue.push({i:b,length:r.length+length,points:[...r.points,...pts,nodes[b]],via:[...r.via,b]});
  }
  throw Error('Unconnected hangar');
}
export function route(from,to,index){
  function end(i,d){
    const p=berth(i,index);p.y+=2;p.z-=docks[i].sign*d;return p;
  }
  const {points,via}=directions(from,to);
  const path=curve([end(from,0),end(from,38),...points,end(to,50),end(to,17)]);
  const length=path.getLength();
  return {path,length,via,d:0,bank:0,x:0,y:0,signal:false,dir:Math.sign(docks[to].y-docks[from].y)};
}
// Lateral control remains live on ramps. The flight computer handles path
// heading and captures the correct berth along the final straight.
export function drive(r,sh,spec,keys,dt){
  const guide=keys.has('KeyG'),braking=keys.has('Space')||keys.has('KeyS');
  if(guide)r.signal=true;
  const left=r.length-r.d;
  const turn=Number(keys.has('KeyD'))-Number(keys.has('KeyA'));
  const trim=Number(keys.has('KeyE'))-Number(keys.has('KeyQ'));
  const boost=keys.has('ShiftLeft');
  const cap=Math.min(spec.max+(boost?28:0),Math.sqrt(Math.max(0,2*46*left)),left*1.36,
    r.signal?Infinity:Math.max(0,74-r.d)*1.6);
  const wanted=braking||!(keys.has('KeyW')||guide)?0:cap;
  sh.speed+=clamp(wanted-sh.speed,-dt*spec.brake,dt*spec.accel);
  r.d=Math.min(r.length,r.d+sh.speed*dt);
  const t=r.d/r.length;
  const point=r.path.getPointAt(t);
  const tangent=r.path.getTangentAt(t);
  const yaw=Math.atan2(tangent.x,-tangent.z);
  const space=smoothstep(r.d,23,80)*smoothstep(left,36,96);
  r.x=damp(r.x,turn*space*6,spec.turn*2,dt);
  r.y=damp(r.y,trim*space*4,5,dt);
  const oldY=sh.pos.y;
  sh.pos.copy(point);
  sh.pos.x+=Math.cos(yaw)*r.x;sh.pos.z+=Math.sin(yaw)*r.x;sh.pos.y+=r.y;
  sh.vy=(sh.pos.y-oldY)/dt;
  sh.yaw+=wrap(yaw-sh.yaw)*(1-Math.exp(-dt*10));
  sh.pitch=damp(sh.pitch,Math.asin(tangent.y)*.68,7,dt);
  sh.bank=damp(sh.bank,-clamp(wrap(yaw-sh.yaw)*2+turn*.24*space,-.56,.56),6,dt);
  sh.thrust=damp(sh.thrust,wanted>0?(boost?1.35:.85):0,10,dt);
}
export function roadLights(scene){
  const o=new T.Object3D();
  const stripe=new T.InstancedMesh(new T.BoxGeometry(.28,.17,2.6),new T.MeshBasicMaterial({color:'#63fff0'}),420);
  stripe.frustumCulled=false;scene.add(stripe);
  const cars=[];
  for(const [j,name] of ['Kite','Comet','Pearl','Pacific'].entries()){
    const [[shell],[trim],[lamps]]=lowHull(name);
    const layers=[shell,trim,lamps].map((g,k)=>{
      const m=new T.InstancedMesh(g,k===0?new T.MeshLambertMaterial():new T.MeshBasicMaterial({vertexColors:true}),streets.length*2);
      m.frustumCulled=false;scene.add(m);return m;
    });
    for(const [i,path] of streets.entries())for(const sign of [-1,1]){
      const slot=i*2+(sign===1?1:0);
      layers[0].setColorAt(slot,new T.Color(['#de755b','#4779a1','#f4cb67','#ece0c9'][(i+j+sign+4)%4]));
    }
    cars.push(layers);
  }
  return (r,time)=>{
    let n=0;
    for(let d=Math.ceil((r.d-12)/9)*9;d<Math.min(r.length,r.d+550);d+=9){
      const f=d/r.length;
      if(f<0)continue;
      const p=r.path.getPointAt(f),t=r.path.getTangentAt(f);
      const a=Math.atan2(-t.x,-t.z);
      for(const s of [-1,1]){
        o.rotation.set(Math.asin(t.y),a,0,'YXZ');
        o.position.set(p.x+s*4*Math.cos(a),p.y-1.8,p.z-s*4*Math.sin(a));
        o.updateMatrix();stripe.setMatrixAt(n++,o.matrix);
      }
    }
    stripe.count=n;stripe.instanceMatrix.needsUpdate=true;
    cars.forEach((layers,j)=>{
      streets.forEach((path,i)=>{
        for(const sign of [-1,1]){
          const u=(time*(32+i%4*5)/path.getLength()+j*.25+i*.057)%1;
          const f=sign===1?u:1-u;
          const p=path.getPointAt(f),t=path.getTangentAt(f).multiplyScalar(sign);
          const a=Math.atan2(-t.x,-t.z);
          o.position.set(p.x+13*Math.cos(a),p.y+1.4,p.z-13*Math.sin(a));
          o.rotation.set(Math.asin(t.y),a,0,'YXZ');
          // Disappear behind each merge beacon before starting the next block.
          o.scale.setScalar(smoothstep(Math.min(u,1-u),0,.04));o.updateMatrix();
          for(const m of layers)m.setMatrixAt(i*2+(sign===1?1:0),o.matrix);
        }
      });
      for(const m of layers)m.instanceMatrix.needsUpdate=true;
    });
    o.scale.setScalar(1);
  };
}
