import * as T from 'three';
import {V,group,mesh,oval,cyl,tube,shadow,bake,pi} from './mesh.js';

// Groom short, tapered locks over a shaded undercoat. All patches on the
// same joint share a single vertex buffer, including the colour transitions.
const coat=new T.MeshStandardMaterial({vertexColors:true,roughness:.91,side:T.DoubleSide});
// Both sides of a lock use the outward normal of the coat.
coat.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
    '#include <normal_fragment_begin>\nnormal *= faceDirection;');
};
function groom(parent){
  const positions=[],normals=[],colors=[],indices=[];
  function vertex(p,n,c){
    positions.push(p.x,p.y,p.z);normals.push(n.x,n.y,n.z);colors.push(c.r,c.g,c.b);
  }
  function patch(center,radii,color,count,length,sweep=0){
    const origin=V(...center),scale=V(...radii),base=new T.SphereGeometry(1,20,14);
    const tint=typeof color==='function'?color:()=>new T.Color(color);
    const offset=positions.length/3;
    for(let i=0;i<base.attributes.position.count;i++){
      const v=V().fromBufferAttribute(base.attributes.position,i);
      vertex(origin.clone().add(v.clone().multiply(scale)),v.clone().divide(scale).normalize(),tint(v).multiplyScalar(.79));
    }
    for(const i of base.index.array)indices.push(i+offset);
    // Fibonacci samples avoid clusters and bald spots on the crown.
    for(let i=0;i<count;i++){
      const h=2*(i+.5)/count-1,r=Math.sqrt(1-h*h),a=i*2.39996;
      const v=V(Math.sin(a)*r,h,Math.cos(a)*r),normal=v.clone().divide(scale).normalize();
      const p=origin.clone().add(v.clone().multiply(scale));
      const flow=V(.25*Math.sin(7*i),-1,sweep+.22*Math.cos(i*11)).projectOnPlane(normal).normalize();
      const side=V().crossVectors(normal,flow).normalize();
      const l=length*(.79+.23*Math.sin(i*2.6)),width=l*(.09+.04*Math.cos(i*5));
      const c=tint(v).multiplyScalar(1+.28*Math.sin(i*4.8)+.13*Math.cos(i*3.1));
      const k=positions.length/3;
      for(let j=0;j<3;j++){
        const u=j*.5;
        const q=p.clone().addScaledVector(flow,l*u).addScaledVector(normal,l*(.34*Math.sin(2.3*u)-.018))
          .addScaledVector(side,width*Math.sin(5*u+i));
        const shade=c.clone().multiplyScalar(.72+.51*u);
        for(const sign of j===2?[0]:[-1,1]){
          vertex(q.clone().addScaledVector(side,sign*width*(1-.39*u)),normal.clone().addScaledVector(side,sign*.24).normalize(),shade);
        }
      }
      indices.push(k,k+1,k+2,k+2,k+1,k+3,k+2,k+3,k+4);
    }
    base.dispose();
  }
  function finish(){
    const geo=new T.BufferGeometry();
    for(const [name,data] of [['position',positions],['normal',normals],['color',colors]])
      geo.setAttribute(name,new T.Float32BufferAttribute(data,3));
    geo.setIndex(indices);mesh(parent,geo,coat).receiveShadow=true;
  }
  return {patch,finish};
}
export function terrier(scene){
  const root=group(scene),body=group(root),neck=group(body,0,.248,.135);
  const head=group(neck,0,.105,.136),tail=group(body,0,.277,-.187);
  const legs=[],ears=[],eyes=[];
  const {smoothstep}=T.MathUtils;
  const grey=v=>{
    const h=v.y+.12*Math.sin(8*v.z)+.07*Math.sin(12*v.x);
    return new T.Color(0xe4c69f).lerp(new T.Color(0x847973),smoothstep(h,-.67,-.07))
      .lerp(new T.Color(0x3a383b),smoothstep(h,-.14,.51));
  };
  const coatBody=groom(body);
  coatBody.patch([0,.217,-.014],[.12,.119,.222],grey,2250,.064,-.64);
  coatBody.patch([0,.218,.119],[.109,.122,.097],grey,510,.041);
  coatBody.finish();
  const plume=groom(tail);
  plume.patch([0,.026,-.044],[.031,.033,.068],0x514847,165,.038,-1);
  plume.finish();
  const ruff=groom(neck);
  ruff.patch([0,.047,.047],[.085,.096,.092],grey,380,.035);
  ruff.finish();
  const band=group(neck,0,.068,.078);band.rotation.x=.89;
  cyl(band,0x5d318b,0,0,0,.103,.032);
  oval(band,0xd4bd98,0,.008,.108,.016,.019,.004);
  const face=groom(head);
  face.patch([0,0,0],[.101,.094,.091],v=>new T.Color(0xd5a575).lerp(new T.Color(0x645041),smoothstep(-v.z,.12,.92)),770,.029);
  face.patch([0,-.034,.063],[.07,.048,.057],0xe6bf8b,410,.029,.2);
  for(const s of [-1,1]){
    face.patch([s*.041,-.042,.081],[.035,.028,.031],0xeaca9b,210,.038);
    face.patch([s*.046,.041,.059],[.042,.018,.026],0xe6bc87,148,.021);
    const eye=group(head,s*.042,.007,.081);eyes.push(eye);
    oval(eye,0x452a1f,0,0,0,.019,.019,.012);
    oval(eye,0x130f0d,0,0,.004,.015,.016,.012);
    oval(eye,0xfffdf1,-.005,.006,.015,.0034,.0034,.002);
    const ear=group(head,s*.079,.058,-.006);ears.push(ear);ear.rotation.z=s*.41;
    const fringe=groom(ear);
    fringe.patch([s*.015,-.031,.004],[.034,.062,.043],
      v=>new T.Color(0x48352a).lerp(new T.Color(0xb68d64),smoothstep(v.y,-.6,.95)),320,.026);
    fringe.finish();
    for(const front of [false,true]){
      const leg=group(root,s*.073,.211,front?.136:-.142),fur=groom(leg);
      legs.push({leg,phase:(front?1:-1)*s});
      fur.patch([0,-.049,0],[.05,.085,front?.047:.058],v=>new T.Color(0xe7c899)
        .lerp(new T.Color(0x786257),smoothstep(v.y,-.19,1)),252,.039);
      fur.patch([0,-.139,-.006],[.04,.058,.041],0xe7c89c,249,.042);
      fur.patch([0,-.179,.009],[.04,.027,.055],0xdfbe91,124,.021,.7);
      fur.finish();
      shadow(root,s*.073,.001,front?.136:-.142,.174,.206);
    }
  }
  face.finish();
  const muzzle=group(head);
  oval(muzzle,0x211917,0,-.019,.122,.027,.019,.017);
  for(const s of [-1,1])oval(muzzle,0x080706,s*.011,-.019,.136,.006,.004,.003);
  tube(muzzle,0x442921,[[-.039,-.051,.111],[0,-.056,.119],[.039,-.051,.111]],.004);
  bake(muzzle).children.forEach(m=>m.castShadow=false);
  const tongue=oval(head,0xd78082,0,-.063,.119,.013,.016,.006);
  const mouth=group(head,0,-.059,.133);
  shadow(root,0,0,0,.506,.834);
  return {root,mouth,pose(clock,dip,run,stride,holding,look){
    const beat=Math.sin(stride)*run;
    body.position.y=.004*Math.sin(clock*4)+.025*beat*beat;
    tail.rotation.y=Math.sin(clock*14)*(.72+.36*run);
    tail.rotation.x=.36+.22*Math.cos(clock*9);
    neck.rotation.x=dip+.053*beat;
    head.rotation.y=look;
    head.rotation.z=(1-run)*.11*Math.sin(clock*2);
    tongue.visible=!holding&&dip<.35;
    tongue.scale.y=.017+.003*Math.sin(clock*16);
    for(const eye of eyes)eye.scale.y=1-.94*smoothstep(Math.cos(clock*2),.982,1);
    for(const ear of ears)ear.rotation.x=.13*Math.sin(clock*4)+.48*beat;
    for(const {leg,phase} of legs){
      leg.rotation.x=.69*phase*beat;
      leg.position.y=.211+.033*run*Math.max(0,phase*Math.cos(stride));
    }
  }};
}
