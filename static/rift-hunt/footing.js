import * as T from 'three';
import {bearing,wrap} from './fieldcraft.js';

const V=()=>new T.Vector3();
const clamp=T.MathUtils.clamp,smooth=T.MathUtils.smoothstep;
const point=V(),offset=V(),up=V().set(0,1,0),surface=V();
const transform=new T.Object3D(),spin=new T.Quaternion(),color=new T.Color();

// One small soft patch per foot. Fade out on the upswing, project onto
// the local tangent plane on uneven ground, and omit submerged feet.
export function contacts(scene,ground){
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,
    vertexShader:`
      varying vec2 st;
      varying float strength;
      void main(){
        st=uv*2.-1.;strength=instanceColor.r;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 st;
      varying float strength;
      void main(){
        float a=max(0.,1.-dot(st,st));
        gl_FragColor=vec4(.014,.009,.004,strength*a*a);
      }`
  });
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),material,32);
  mesh.frustumCulled=false;mesh.count=0;
  mesh.setColorAt(0,color);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(mesh);
  function add(x,z,yaw,w,h,strength){
    if(strength<.015||mesh.count>=32)return;
    const y=ground(x,z);
    surface.set(ground(x-.18,z)-ground(x+.18,z),.36,ground(x,z-.18)-ground(x,z+.18)).normalize();
    transform.position.set(x,y+.031,z);
    transform.quaternion.setFromUnitVectors(up,surface).multiply(spin.setFromAxisAngle(up,yaw));
    transform.scale.set(w,1,h);transform.updateMatrix();
    mesh.setMatrixAt(mesh.count,transform.matrix);
    mesh.setColorAt(mesh.count++,color.setScalar(strength));
  }
  return {add,begin(){mesh.count=0;},end(){
    mesh.visible=mesh.count>0;
    if(mesh.visible)mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
  }};
}

// All transforms are layered on top of the current clip. Undo them after
// drawing so constant animation tracks never accumulate an extra rotation.
export function gait(rig,ground,contact){
  const joint=name=>rig.bones.get(name);
  const chest=joint('Spine1'),throat=joint('Neck2');
  const tail=['Tail','Tail2','Tail4','Tail6'].map(joint);
  const feet=['Left','Right'].map(side=>({
    foot:joint(side+'Foot'),toe:joint(side+'ToeBase'),thigh:joint(side+'UpLeg')
  }));
  const rest=[chest,throat,...tail,...feet.flatMap(f=>[f.foot,f.toe,f.thigh])].map(b=>({
    b,q:b.quaternion.clone(),s:b.scale.clone(),p:b.position.clone()
  }));
  let yaw=0,curve=0,previous=-1;
  return {restore(){
    for(const {b,q,s,p} of rest){b.position.copy(p);b.scale.copy(s);b.quaternion.copy(q);}
  },pose(rex,player,clip,t,dt,d){
    for(const {b,q,s,p} of rest){p.copy(b.position);q.copy(b.quaternion);s.copy(b.scale);}
    const reset=previous<0||previous>t||t-previous>.3;
    const rate=reset||!dt?0:clamp(wrap(rex.yaw-yaw)/dt,-3,3);
    curve=reset?0:T.MathUtils.lerp(curve,rate,1-Math.exp(-dt*6));
    yaw=rex.yaw;previous=t;
    const alive=rex.hp>0,run=clip==='run',scale=rex.crown?.height??1;
    const phase=rex.gait*2*Math.PI;
    const look=clamp(wrap(bearing(rex,player)-rex.yaw),-1,1);
    const watch=alive&&!rex.blind&&rex.visible&&d<33;
    const blink=Math.max(0,1-Math.abs(((t+rex.id*1.7)%5.73)-3.42)/.093);
    rig.gaze.set(watch?look:0,alive&&!rex.blind?smooth(blink,0,1):1);
    rig.saliva.opacity=alive?.38+.18*Math.sin(t*3):.14;
    if(!alive)return;
    const breath=Math.sin(t*(rex.wind?5.4:run?4.6:2.68)+rex.id);
    chest.scale.x*=1+breath*(rex.wind?.036:.019);
    throat.scale.x*=1+.018*Math.cos(t*4)+.043*(clip==='roar'?1:0);
    throat.rotateZ((watch?.104*look:0)+.013*Math.sin(t*2.23));
    throat.rotateX(.014*breath+(rex.limp&&run?.085*Math.max(0,Math.sin(phase)):0));
    tail.forEach((b,i)=>b.rotateZ(.05*curve+.037*Math.sin(t*2.2-.75*i)+
      (run?.054*Math.sin(phase-.45*i):0)));
    if(d>32||rex.mode==='snared')return;
    rig.model.updateMatrixWorld(true);
    for(const [i,{toe,foot,thigh}] of feet.entries()){
      point.setFromMatrixPosition(toe.matrixWorld);
      const groundY=ground(point.x,point.z),lift=point.y-groundY-.175*scale;
      const weight=1-smooth(lift,.062,.46);
      const dx=.26*Math.sin(rex.yaw),dz=-.26*Math.cos(rex.yaw);
      const slope=(ground(point.x+dx,point.z+dz)-ground(point.x-dx,point.z-dz))/.52;
      const limp=run&&rex.limp&&i===0?.083:0;
      // Translate the ankle in its parent's coordinates, retaining the
      // flight phase of each stride. Flex the toes into the bank.
      offset.setFromMatrixPosition(foot.matrixWorld);
      offset.y+=clamp(-lift,-.15,.24)*weight+limp;
      foot.position.copy(foot.parent.worldToLocal(offset));
      toe.rotateX(-weight*clamp(slope,-.36,.36));
      toe.scale.x*=1+.095*weight;
      thigh.scale.x*=1+.055*weight;
      contact.add(point.x+dx,point.z+dz,-rex.yaw,1.32*scale,2.09*scale,weight*.78);
    }
  }};
}
