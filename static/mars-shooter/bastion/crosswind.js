import * as T from 'three';
import {assembly,finish,paint} from '../finish.js';

const {sin,cos,PI}=Math;
const V=T.Vector3;
// A repeating volume of windblown dust, with near grit travelling in the
// same world direction even when the player turns to look back.
export function crosswind(g,field,parent){
  const {scene}=field,wind=new T.Group();parent.add(wind);
  const fogColor=scene.fog.color.clone(),haze=new T.Color(0xcb7946);
  const sky=new T.Mesh(new T.SphereGeometry(72,24,14),new T.MeshBasicMaterial({
    fog:false,side:T.BackSide,transparent:true,depthWrite:false,color:haze}));
  sky.renderOrder=-4;wind.add(sky);
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({
    map:g.world.glow,color:0xffb26d,transparent:true,depthWrite:false,fog:false}),74);
  mesh.frustumCulled=false;wind.add(mesh);
  const grit=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({
    color:0xffc692,transparent:true,depthWrite:false}),570);
  grit.frustumCulled=false;wind.add(grit);
  const pose=new T.Object3D(),wrap=(x,r)=>T.MathUtils.euclideanModulo(x+r,2*r)-r;
  const rng=n=>T.MathUtils.euclideanModulo(sin(n*16.594)*172.46,1);
  function blow(t,a){
    const eye=g.camera.position;
    scene.fog.color.copy(fogColor).lerp(haze,a);
    scene.fog.density=.0074+.089*a;
    sky.position.copy(eye);sky.material.opacity=Math.min(1,1.21*a);
    mesh.material.opacity=.078+.288*a;grit.material.opacity=.58*a;
    for(const batch of [mesh,grit]){
      const fine=batch===grit,r=fine?9:23;
      for(let j=0;j<batch.count;j++){
        const k=rng(j+14),u=rng(j+315);
        pose.position.set(eye.x+wrap(u*2*r+t*(6+7*k)-eye.x,r),
          (fine?eye.y:Math.max(.34,eye.y-1))+wrap(27*k+t*.34+sin(j+t),fine?4:3.5),
          eye.z+wrap(74*rng(j+22)+t*(u-1)-eye.z,r));
        if(fine){
          pose.rotation.set(0,u*.37-.12,.08*sin(j*24));pose.scale.set(.069+k*.17,.009+k*.013,.011);
        }else{
          pose.quaternion.copy(g.camera.quaternion);pose.rotateZ(.22*sin(j*5+t*.39));
          pose.scale.set(12+9*u,2+k*6,1);
        }
        pose.updateMatrix();batch.setMatrixAt(j,pose.matrix);
      }
      batch.instanceMatrix.needsUpdate=true;
    }
  }
  function clear(){scene.fog.color.copy(fogColor);scene.fog.density=.0074;}
  // Collapsed canopy and webbing just off the landing point.
  const props=new T.Group();parent.add(props);
  const mats=finish(g.environment),a=assembly(mats,1.7);
  a.fabric.side=T.DoubleSide;
  for(let j=0;j<12;j++){
    const x=2.5+j*.41;
    const geo=new T.PlaneGeometry(.411,5,5,18),p=geo.attributes.position;
    for(let i=0;i<p.count;i++){
      const u=p.getX(i),z=p.getY(i);
      p.setXYZ(i,u+.43*sin(z),.15+(.23+.31*cos(7.65*u)+.16*sin(z*3+j*.4))*(1.1+sin(z+.6)),z+sin(x));
    }
    geo.computeVertexNormals();
    a.add(geo,j%3===0?paint.rust:paint.bone,x,.08,-190,undefined,a.fabric);
    if(j%2===0)a.add(new T.TubeGeometry(new T.LineCurve3(new V(1,.046,-193),new V(x,.24,-191.5)),2,.014,4),paint.bone,0,0,0);
  }
  // Low broken basalt and pairs of hazard posts sweep through the edges of
  // the rear view. Keep the entire driving corridor and the trail clear.
  const verge=assembly(mats,2.4);
  for(const d of [-1,1]){
    for(let i=0;i<170;i++){
      const z=24-rng(i*7+d)*228,x=d*(9.3+16*rng(i+98*d));
      const k=.19+(Math.abs(x)>16?2.66:.43)*rng(i*8+d)**4;
      verge.add(new T.DodecahedronGeometry(k),i%3?0x66362b:0x9c5c38,x,.018,z,[i,x,z],mats.fabric);
    }
    for(let j=0;j<18;j++){
      const x=d*(10.2+1.5*sin(j)),z=18-11.7*j;
      verge.box(paint.iron,x,.714,z,.176,1.49,.184);
      verge.box(paint.rust,x,1.17,z,.23,.39,.241);
      verge.stripe(0xffb347,x,1.3,z,.246,.086,.248);
    }
  }
  const vergeMesh=verge.done();vergeMesh.traverse(m=>m.castShadow=false);parent.add(vergeMesh);
  const flares=[];
  for(let j=0;j<9;j++){
    const x=j===8?0:2.8*cos(j*1.51),z=-188+j*6.5;
    a.drum(paint.coal,x,.21,z,.056,.51,'y',8);
    a.drum(new T.Color(8,1.24,.02),x,.51,z,.043,.18,'y',8,.044,mats.lit);
    const glow=new T.Sprite(new T.SpriteMaterial({map:g.world.glow,color:0xff700b,blending:T.AdditiveBlending,depthWrite:false}));
    glow.position.set(x,.63,z);props.add(glow);flares.push(glow);
  }
  props.add(a.done());
  return {blow,clear,trail(t,on){
    props.visible=on;
    if(!on)return;
    flares.forEach((s,i)=>{
      s.scale.setScalar(2.1+.37*sin(t*26+i)+.19*sin(t*67));
      field.rod(s.position,s.position.clone().add(new V(.15,.13+.09*sin(i+t*23),0)),.036,field.hot);
      field.smoke(s.position,t+i,.26,0xc16427,2);
    });
  }};
}
