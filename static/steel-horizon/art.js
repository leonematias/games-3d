import * as T from 'three';
import {GLTFLoader} from '../castle-siege/vendor/GLTFLoader.js';
import {clone} from '../castle-siege/vendor/SkeletonUtils.js';

export const clamp=T.MathUtils.clamp, V=T.Vector3;
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const place=(parent,m,x,y,z)=>{
  parent.add(m);
  m.position.set(x,y,z);
  return m;
};
const cube=new T.BoxGeometry(), paints=new Map();
export function box(parent,x,y,z,w,h,d,c,lit=false){
  const key=c+':'+lit;
  if(!paints.has(key)) paints.set(key,lit?new T.MeshBasicMaterial({color:c}):new T.MeshStandardMaterial({color:c}));
  const m=place(parent,new T.Mesh(cube,paints.get(key)),x,y,z);
  m.scale.set(w,h,d);
  m.castShadow=m.receiveShadow=!lit;
  return m;
}
export function texture(w,h,paint){
  const c=document.createElement('canvas');
  c.width=w;c.height=h;
  paint(c.getContext('2d'),w,h);
  const map=new T.CanvasTexture(c);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  return map;
}
export function sign(group,x,y,z,w,label,bg='#123740',fg='#ffdb8b'){
  const map=texture(512,128,g=>{
    g.fillStyle=bg;g.fillRect(0,0,512,128);
    g.strokeStyle=fg;g.lineWidth=4;g.strokeRect(7,7,498,114);
    g.fillStyle=fg;g.font='900 74px Arial';g.textAlign='center';
    g.fillText(label,256,91,462);
  });
  return place(group,new T.Mesh(new T.PlaneGeometry(w,w/4),new T.MeshBasicMaterial({map})),x,y,z);
}
export function ring(scene,x,y,z,r,color=0x83ffe1,width=r*.035){
  return place(scene,new T.Mesh(new T.RingGeometry(r-width,r,64),
    new T.MeshBasicMaterial({color,side:T.DoubleSide})),x,y,z);
}
export function shadow(scene,w,d){
  const map=texture(64,64,g=>{
    const a=g.createRadialGradient(32,32,0,32,32,32);
    a.addColorStop(0,'#081018d0');a.addColorStop(.55,'#09131b80');a.addColorStop(1,'#09131b00');
    g.fillStyle=a;g.fillRect(0,0,64,64);
  });
  const m=place(scene,new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false})),0,.04,0);
  m.rotation.x=-Math.PI/2;
  return m;
}
// Coveralls, rescue vest, hair, complexion, height and build. All six use
// the same animated garment meshes, with the vest colors paired by yard.
const uniforms=[
  [0x365467,0xffb32c,0x39291e,0xe7b290,1.86,1.02],
  [0x516354,0xffb32c,0x211917,0x965d40,1.78,.98],
  [0x3b5456,0xff8524,0x864327,0xf0c3a0,1.82,1.06],
  [0x414f65,0xff8524,0x241c18,0xba7956,1.91,.95],
  [0x5d6251,0xffd247,0x291e1a,0x774931,1.84,1.07],
  [0x465c68,0xffd247,0x785236,0xd49871,1.76,.97]
];
function dressCrew(model,[suit,vest,hair,skin]){
  const colors={cloth_coverall:suit,cloth_hi_vis_vest:vest,cloth_hair_buzz:hair,
    face_brows:hair,part_hi_vis_vest_bands:0xfff4d5};
  model.traverse(o=>{
    if(o.name==='headset'||o.name==='equip_hand_radio')o.visible=false;
    if(!o.isMesh)return;
    const {name}=o.material;
    const color=name.startsWith('skin_')?skin:colors[name];
    if(!color)return;
    o.material=o.material.clone();
    o.material.color.setHex(color);
    if(name==='part_hi_vis_vest_bands')o.material.emissive.setHex(0x655637);
  });
}
export async function characters(withCrew=false){
  const loader=new GLTFLoader(),ids=['tank-crew-leon','us-soldier'];
  if(withCrew)ids.push('ground-crew-felix');
  const [player,guard,crew]=await Promise.all(ids.map(id=>loader.loadAsync('/games-3d/character/api/characters/'+id+'/glb')));
  const gun=guard.scene.getObjectByName('equip_rifle');
  const shoot=guard.animations.find(clip=>clip.name==='shoot');
  return (scene,isGuard=false,crewId=null)=>{
    const uniform=uniforms[crewId];
    const asset=uniform?crew:isGuard?guard:player,model=clone(asset.scene);
    if(uniform)dressCrew(model,uniform);
    // Update the cloned bones before measuring the skinned vertices. The
    // cached mesh bounds underestimate Leon's height relative to the guards.
    model.updateMatrixWorld(true);
    const root=new T.Group(),b=new T.Box3().setFromObject(model,true);
    const scale=(uniform?.[4]??1.85)/(b.max.y-b.min.y);
    model.scale.setScalar(scale);model.scale.x*=uniform?.[5]??1;
    model.position.y=-b.min.y*scale;
    const socket=model.getObjectByName('socket_rightHandWeapon_rightHand');
    const gear=isGuard?model.getObjectByName('equip_rifle'):uniform?null:gun.clone();
    if(gear){
      if(!isGuard)socket.add(gear);
      gear.visible=false;
    }
    model.traverse(o=>{
      if(o.isMesh){o.frustumCulled=false;o.castShadow=true;}
    });
    root.add(model);scene.add(root);
    const mixer=new T.AnimationMixer(model),shade=shadow(root,1.25,1);
    let active;
    return {root,shade,arm(on){if(gear)gear.visible=on;},move(speed,dt,gesture){
      if(gear&&!isGuard)gear.visible=gesture==='shoot';
      const name=gesture||(speed>4?'run':speed>.1?'walk':'idle');
      const action=mixer.clipAction(name==='shoot'?shoot:T.AnimationClip.findByName(asset.animations,name));
      if(active!==action){
        active?.fadeOut(.14);active=action.reset().fadeIn(.14).play();
        if(uniform&&name==='idle')action.time=action.getClip().duration*((crewId*.37)%1);
      }
      shade.position.y=.035;mixer.update(dt);
    }};
  };
}
