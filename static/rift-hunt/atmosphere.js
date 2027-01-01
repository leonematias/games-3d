import * as T from 'three';
import {drips,mist,pollen} from './weather.js';
import {dragonflies} from './insects.js';

// Thin shafts share the direction of the baked sun. Scatter them in fans
// with a softer, wider volume in the middle and a few sharp streaks.
export function atmosphere(scene,rng,forest) {
  const {uniforms,ground,litter,dry}=forest;
  const slope=uniforms.slope.value;
  const radial=document.createElement('canvas');radial.width=radial.height=128;
  const ctx=radial.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64);
  for(const [x,alpha] of [[0,1],[.1,.82],[.32,.43],[.64,.115],[1,0]])
    g.addColorStop(x,'rgba(255,255,255,'+alpha+')');
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
  const map=new T.CanvasTexture(radial);
  const haze={transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false,map};
  const glow=new T.Sprite(new T.SpriteMaterial({...haze,color:0xffab57,opacity:1.24}));
  glow.position.set(-4.6,10.7,-12.6);glow.scale.set(11,11,1);scene.add(glow);
  const beamMat=new T.MeshBasicMaterial({...haze,color:0xffbd74,opacity:.022,
    side:T.DoubleSide,forceSinglePass:true});
  const stems=[[-7.4,-4],[-9,3],[-6,7],[5,-4],[9,12],[18,11],[-22,12],[-17,-9]];
  for(let i=0;i<18;i++) stems.push([rng()*50-25,rng()*50-25]);
  const beams=new T.InstancedMesh(new T.PlaneGeometry(1,1),beamMat,stems.length*6);
  const tmp=new T.Object3D();
  const dir=new T.Vector3(slope.x,1,slope.y).normalize();
  tmp.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir);
  let k=0;
  for(const [x,z] of stems) for(let j=0;j<6;j++) {
    const h=4+rng()*2;
    tmp.position.set(x+2.4*(rng()-.5)+slope.x*h,h,z+2*(rng()-.5)+slope.y*h);
    tmp.scale.set(j===0?5:.22+rng()*1.23,18+rng()*8,1);
    tmp.updateMatrix();beams.setMatrixAt(k++,tmp.matrix);
  }
  scene.add(beams);

  mist(scene,rng,forest);
  pollen(scene,rng,uniforms);
  drips(scene,rng,forest);
  const flies=dragonflies(scene,rng,forest);

  // Curl, tumble, settle and fade into the litter before the next fall.
  const leaves=new T.InstancedMesh(litter,dry,178);
  leaves.frustumCulled=false;
  leaves.instanceMatrix.setUsage(T.DynamicDrawUsage);
  leaves.receiveShadow=true;
  scene.add(leaves);
  const fall=Array.from({length:leaves.count},(_,i)=>{
    const age=rng(),size=.12+rng()*.14,value=.24+rng()*.86;
    leaves.setColorAt(i,new T.Color(value,value,value));
    return [rng()*54-27,rng()*54-27,age,size,8+rng()*6];
  });
  // A few lower branches bordering the first clearing.
  fall[0]=[-10.8,3,.57,.21,11];
  fall[1]=[-6.1,1,.45,.16,9];
  fall[2]=[-11,-2,.42,.24,14];
  return (t,rex,camera)=>{
    const eye=camera.position;
    flies(t,eye,rex);
    if(forest.land)glow.position.set(eye.x+4.6,eye.y+9.6,eye.z-21.2);
    for(let i=0;i<fall.length;i++) {
      let [x,z,start,size,period]=fall[i];
      if(forest.land){
        x+=54*Math.round((eye.x-x)/54);z+=54*Math.round((eye.z-z)/54);
      }
      const u=(start+t/period)%1;
      const travel=Math.min(1,u/.86);
      const phase=travel*period*(2.3+size*4)+i;
      const float=1-T.MathUtils.smoothstep(travel,.88,1);
      const flutter=Math.max(0,1-Math.hypot(x-rex.x,z-rex.z)/6)*rex.shake;
      const px=x+travel*2.75+.49*Math.sin(phase)+flutter;
      const pz=z+travel*1.2+.33*Math.cos(phase*.73);
      const height=(1-travel)*7.4+.1*Math.cos(phase*2)*float;
      tmp.position.set(px,ground(px,pz)+.016+height,pz);
      tmp.rotation.set(float*.86*Math.sin(phase*1.66),phase*.92,float*.7*Math.cos(phase));
      const fade=Math.min(1,u*16,(1-u)*12);
      tmp.scale.set(.53,1,1).multiplyScalar(size*fade);
      tmp.updateMatrix();
      leaves.setMatrixAt(i,tmp.matrix);
    }
    leaves.instanceMatrix.needsUpdate=true;
  };
}
