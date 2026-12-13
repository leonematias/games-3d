// The game controls distance and time. Sample each skinned clip at that same
// point so a paused volley and a bookmarked scene never drift out of sync.
import * as T from 'three';
import {GLTFLoader} from '../castle-siege/vendor/GLTFLoader.js';
import {clone} from '../castle-siege/vendor/SkeletonUtils.js';
import {ball,batch,group,line,mesh} from '../interactive-stories/shapes.js';

const kit={
  santos:['#f5efe2','#ede8de','#ebdfca','#80462e','#1e1919'],
  brazil:['#1946a2','#f1eade','#23458a','#80462e','#1e1919'],
  mate:['#f5efe2','#ede8de','#ebdfca','#ba7655','#392723'],
  sweden:['#f3c02c','#28447b','#ddb335','#e2ab85','#98703e'],
  keeper:['#273138','#272c32','#272c32','#cb8967','#513525']
};
const templates=new Map(), loader=new GLTFLoader();
function source(role){
  if(role==='santos'||role==='brazil') return 'striker.glb';
  const id={boy:'pele-nine',street:'pele-nine',dad:'pele-dad'}[role]||'ren-kisaragi';
  return '/games-3d/character/api/characters/'+id+'/glb';
}
function number(role){
  const c=document.createElement('canvas');
  c.width=c.height=128;
  const g=c.getContext('2d');
  g.font='bold 102px Arial';g.fillStyle=role==='brazil'?'#f8f4df':'#202b41';
  g.textAlign='center';g.fillText(({brazil:'10',sweden:'4',mate:'8'})[role]||'10',64,103);
  const map=new T.CanvasTexture(c);
  map.flipY=false;map.colorSpace=T.SRGBColorSpace;
  return new T.MeshLambertMaterial({map,alphaTest:.35,side:T.DoubleSide});
}
// Project the cotton weave, sewn collar and badge in bind-pose coordinates.
// Per-vertex UVs deform with the shirt when the arms and spine turn.
function shirtMap(m,role,base){
  const cv=document.createElement('canvas');
  cv.width=768;cv.height=512;
  const c=cv.getContext('2d');
  c.fillStyle=base;c.fillRect(0,0,768,512);
  // The two halves hold the front and back, each 70 cm wide.
  const trim=role==='brazil'?'#e9dab5':role==='sweden'?'#234476':'#342e26';
  for(const mid of [192,576]){
    c.fillStyle=trim;
    c.beginPath();c.ellipse(mid,0,65,mid===192?84:31,0,0,2*Math.PI);c.fill();
    c.fillStyle=base;
    c.beginPath();c.ellipse(mid,0,57,mid===192?72:24,0,0,2*Math.PI);c.fill();
  }
  if(role!=='keeper'){
    c.save();c.translate(251,141);c.scale(.9,1.32);
    c.beginPath();c.moveTo(-19,-18);c.lineTo(19,-18);
    c.quadraticCurveTo(19,14,0,25);c.quadraticCurveTo(-19,14,-19,-18);
    c.strokeStyle='#eed28c';c.lineWidth=4;c.stroke();c.clip();
    c.fillStyle=role==='brazil'?'#eed18a':role==='sweden'?'#25528a':'#242729';
    c.fillRect(-19,-18,38,45);
    if(role==='mate'||role==='santos'){
      c.fillStyle='#ece9dd';
      for(let x=-14;x<=14;x+=10) c.fillRect(x,-9,5,37);
    } else {
      c.fillStyle=role==='brazil'?'#417149':'#f6d245';
      c.fillRect(-4,-19,8,46);c.fillRect(-19,-4,38,8);
    }
    c.restore();
  }
  for(let x=0;x<768;x+=3){
    c.fillStyle=x%2?'#ffffff0d':'#120d1112';c.fillRect(x,0,1,512);
  }
  const geo=m.geometry=m.geometry.toNonIndexed(), a=geo.attributes.position;
  const uv=new Float32Array(a.count*2);
  for(let i=0;i<a.count;i+=3){
    const front=a.getZ(i)+a.getZ(i+1)+a.getZ(i+2)>.09;
    for(let k=i;k<i+3;k++){
      uv[2*k]=(front?.25:.75)+a.getX(k)/1.4;
      uv[2*k+1]=(a.getY(k)-.98)/.567;
    }
  }
  geo.setAttribute('uv',new T.BufferAttribute(uv,2));
  const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;
  m.material.map=map;m.material.color.set(0xffffff);
}

function dress(actor,role){
  const [shirt,shorts,socks,skin,hair]=kit[role]||[];
  actor.traverse(m=>{
    if(!m.isMesh) return;
    m.castShadow=true;m.frustumCulled=false;
    if(!shirt) return;
    const name=m.material.name;
    if(name==='kit_number'){
      if(role==='keeper') m.visible=false;
      else m.material=number(role);
      return;
    }
    const color=name.startsWith('skin')?skin:{
      kit_shirt:shirt,kit_shorts:shorts,kit_socks:socks,
      cloth_boots_low:'#231f1c',cloth_hair_short:hair,cloth_hair_buzz:hair,eye_iris:'#33271c'
    }[name];
    if(color){
      m.material=m.material.clone();
      m.material.color.set(color);m.material.roughness=.85;
      if(name==='kit_shirt') shirtMap(m,role,shirt);
    }
  });
}

const V=T.Vector3, Q=T.Quaternion;
const world=b=>b.getWorldPosition(new V());
// Rotate a bone in world coordinates, leaving the bind pose intact.
function turn(b,q,amount){
  const frame=b.parent.getWorldQuaternion(new Q());
  const rotation=frame.clone().invert().multiply(q).multiply(frame).multiply(b.quaternion);
  b.quaternion.slerp(rotation,amount);
}
function point(b,child,at,t){
  const from=world(b), direction=world(child).sub(from).normalize();
  turn(b,new Q().setFromUnitVectors(direction,at.clone().sub(from).normalize()),t);
}
// Bend the elbow down and to the outside as the hand reaches a shoulder.
function reach(bone,at,t,side='Left'){
  const arm=bone(side+'Arm'), elbow=bone(side+'ForeArm'), hand=bone(side+'Hand');
  const from=world(arm), axis=at.clone().sub(from).normalize();
  const a=world(elbow).distanceTo(from), b=world(hand).distanceTo(world(elbow))+.06;
  const d=T.MathUtils.clamp(from.distanceTo(at),Math.abs(a-b)+.001,a+b);
  const h=(d*d+a*a-b*b)/(2*d);
  const pole=new V(.18,-1,.32).projectOnPlane(axis).normalize();
  const bend=from.clone().addScaledVector(axis,h).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-h*h)));
  point(arm,elbow,bend,t);
  point(elbow,hand,at,t);
}

function loadModel(url){
  if(!templates.has(url))templates.set(url,loader.loadAsync(url).catch(err=>{
    templates.delete(url);throw err;
  }));
  return templates.get(url);
}

export function player(scene,role,x,z){
  const root=group(scene,x,0,z), url=source(role);
  // Keep a generous target around moving limbs for touch input.
  const target=mesh(root,new T.BoxGeometry(.82,1.78,.69),new T.MeshBasicMaterial({visible:false}),0,.89,0);
  const result={root,target,pose(){}};
  // The younger rig ships walking clips. Borrow only joint rotations for
  // football moves so the striker's longer limbs never change the child's scale.
  const sourceModel=loadModel(url);
  const footballMoves=role==='street'?loadModel('striker.glb'):null;
  result.ready=Promise.all([sourceModel,footballMoves]).then(([{scene:model,animations},striker])=>{
    const actor=clone(model);
    dress(actor,role);
    const scale=({santos:.93,brazil:.97,keeper:1.04,sweden:1.02})[role]||1;
    actor.scale.multiplyScalar(scale);

    root.add(actor);
    const mixer=new T.AnimationMixer(actor);
    const clips=new Map(animations.map(c=>[c.name,c]));
    if(striker)for(const clip of striker.animations){
      if(!clips.has(clip.name)){
        const rotations=clip.tracks.filter(track=>track.name.endsWith('.quaternion'));
        clips.set(clip.name,new T.AnimationClip(clip.name,clip.duration,rotations));
      }
    }
    const actions=new Map();
    const bone=name=>actor.getObjectByName('mixamorig'+name);
    const home=!kit[role], dad=role==='dad';
    const overrides=(home||role==='keeper'?
      ['Head','LeftArm','LeftForeArm','RightArm','RightForeArm']:['Head']).map(name=>[bone(name),new Q()]);
    function sample(name,time,weight){
      if(!weight) return;
      if(!actions.has(name)) actions.set(name,mixer.clipAction(clips.get(name)).play());
      const action=actions.get(name);
      action.weight=weight;
      action.time=Math.min(.999,time)*action.getClip().duration;
    }
    let posed=false;
    result.pose=({step=0,run=0,hug=0,cheer=0,dive=0,guard=0,move,time=0,watch}={})=>{
      if(posed) for(const [b,q] of overrides) b.quaternion.copy(q);
      for(const action of actions.values()) action.weight=0;
      const kick=move?Math.min(1,time*15,Math.max(0,(1-time)*6)):0;
      let rest=1;
      for(const [name,t,weight] of [
        [move,time,kick],['cheer',.24*cheer,cheer],['dive',.70*dive,dive],
        ['jog',(step/Math.PI/2)%1,run],['ready',.18,guard]
      ]){
        const part=Math.min(rest,weight);
        sample(name,t,part);rest-=part;
      }
      sample(dad?'sit_idle':'idle',.14,rest);
      actor.position.y=.004+.037*guard+.025*cheer;
      mixer.update(0);
      for(const [b,q] of overrides) q.copy(b.quaternion);
      posed=true;
      if(watch){
        const head=bone('Head'), aim=watch.clone().sub(world(head));
        const pitch=-T.MathUtils.clamp(Math.atan2(aim.y,Math.hypot(aim.x,aim.z)), -.36,.61);
        const axis=new V(1,0,0).applyQuaternion(root.quaternion);
        turn(head,new Q().setFromAxisAngle(axis,pitch),1);
      }
      if(dive){
        reach(bone,new V(-2.6,.72,-4.73),dive);
        reach(bone,new V(-2.56,.49,-4.65),dive,'Right');
      }
      if(dad){
        if(hug<1) reach(bone,new V(-1.53,1.13,-1.48),1-hug,'Right');
        turn(bone('Head'),new Q().setFromEuler(new T.Euler(.36*(1-hug),.78*hug,0)),1);
      }
      if(home&&hug) reach(bone,dad?new V(-1.04,1.02,-1.6):new V(-1.35,.91,-1.57),hug);
    };
    result.pose();
  });
  return result;
}

export function football(scene){
  const root=group(scene);
  ball(root,0x91502d,0,0,0,.217);
  // Eighteen leather panels wrap around a shared sphere in six groups.
  for(let axis=0;axis<3;axis++) for(const side of [-1,1]){
    function point(a,b){
      const v=[0,0,0];v[axis]=side;v[(axis+1)%3]=a;v[(axis+2)%3]=b;
      return new T.Vector3(...v).setLength(.218).toArray();
    }
    for(const b of [-1,-.29,.29,1]){
      line(root,0x472314,.004,Array.from({length:9},(_,k)=>point(k/4-1,b)));
    }
  }
  batch(root);root.scale.setScalar(.6);
  // A smaller leather ball should still be easy to tap.
  mesh(root,new T.SphereGeometry(.42,12,8),new T.MeshBasicMaterial({visible:false}));
  return root;
}
