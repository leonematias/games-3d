// Shared by the offline baker and both browser scenes. Y up, metres.
import * as T from '../nuclear-tank-mobile/vendor/three.module.js';

export function kit(seed=88){
  const xyz=[],normals=[],dye=[],uv=[],index=[],casters=[],lights=[],blocks=[];
  const v=new T.Vector3(),rot=new T.Euler(),ink=new T.Color();
  const random=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  function add(g,c,x,y,z,r=0,id=0,casts=true){
    const base=xyz.length/3,{position,normal,uv:st}=g.attributes;
    rot.set(...(Array.isArray(r)?r:[0,r,0]));
    ink.setHex(c);
    for(let j=0;j<position.count;j++){
      v.fromBufferAttribute(position,j).applyEuler(rot);
      xyz.push(x+v.x,y+v.y,z+v.z);
      v.fromBufferAttribute(normal,j).applyEuler(rot);
      normals.push(v.x,v.y,v.z);
      dye.push(ink.r,ink.g,ink.b,id);
      uv.push(st.getX(j),st.getY(j));
    }
    for(const i of g.index.array){
      index.push(i+base);
      if(casts)casters.push(i+base);
    }
    g.dispose();
  }
  function box(c,x,y,z,w,h,d,id=0,r=0,step=2,casts=true){
    const sub=a=>Math.ceil(a/step);
    add(new T.BoxGeometry(w,h,d,sub(w),sub(h),sub(d)),c,x,y,z,r,id,casts);
  }
  function plane(c,x,y,z,w,h,r,id,step=.28,casts=false){
    add(new T.PlaneGeometry(w,h,Math.ceil(w/step),Math.ceil(h/step)),c,x,y,z,r,id,casts);
  }
  function tube(c,x,y,z,rad,h,id=0,r=0,top=rad,casts=true,n=16){
    add(new T.CylinderGeometry(top,rad,h,n,Math.ceil(h/.58)),c,x,y,z,r,id,casts);
  }
  function ball(c,x,y,z,s,id=0,casts=false){
    add(new T.SphereGeometry(s,14,10),c,x,y,z,0,id,casts);
  }
  function rod(c,a,b,r,id=0){
    const p=new T.Vector3(...a),d=new T.Vector3(...b).sub(p),len=d.length();
    p.addScaledVector(d,.5);
    const g=new T.CylinderGeometry(r,r,len,8);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()));
    add(g,c,p.x,p.y,p.z,0,id);
  }
  function block(x,z,w,d){blocks.push([x,z,w/2+.2,d/2+.2]);}
  function lamp(x,y,z,r,power,channel){
    if(![0,1,2,3].includes(channel))throw Error('Unknown lamp circuit');
    lights.push(x,y,z,r,power,channel);
  }
  function finish(){
    const g=new T.BufferGeometry();
    for(const [key,data,size] of [['position',xyz,3],['normal',normals,3],['pigment',dye,4],['uv',uv,2]])
      g.setAttribute(key,new T.Float32BufferAttribute(data,size));
    g.setIndex(index);
    const inputs=[g.attributes.position.array,g.attributes.normal.array,new Uint32Array(casters),
      new Float32Array(lights),g.attributes.pigment.array];
    let hash=2166136261;
    for(const list of inputs)for(const n of list)hash=Math.imul(hash^Math.round(n*1000),16777619);
    return {g,inputs,blocks,signature:hash>>>0};
  }
  return {add,box,plane,tube,ball,rod,block,lamp,random,finish};
}
