import * as T from 'three';

// Directions point from the mark to the instrument. One world unit = 1 m.
// Each sequence has its own rig. The same exposure holds across reverse shots.
const rigs={
  transit:{
    name:'Orbital sun',sky:0x799ed7,ground:0x1b213f,fill:.52,
    key:[0xffc18c,5.3,[6,4,-4]],rim:[0x52caf9,2.6,[-5,2,3]],
    mark:[0,0,-7],extent:12,grade:[-.25,-.3,1.14,.22,.47]},
  hearing:{
    name:'Observation window',sky:0x829ec5,ground:0x543449,fill:.46,
    key:[0xffd5b2,1.31,[1,2.1,2.8]],rim:[0x63ddff,3.4,[-.6,1,-3]],
    mark:[0,1.35,0],extent:2.6,grade:[-.28,-.16,1.1,.23,.52]},
  blackout:{
    name:'Emergency circuit',sky:0x6682a8,ground:0x281331,fill:.19,
    key:[0x98c6ff,.27,[-2,4,1]],rim:[0x5fd7ff,1.1,[2,3,-6]],
    mark:[0,1,-5],extent:11,grade:[-.16,-.45,1.18,.31,.58]},
  westward:{
    name:'Low sun',sky:0xffd4b5,ground:0x465677,fill:.98,
    key:[0xffb467,4.5,[-.6,.25,-1]],rim:[0xffc081,.58,[-4,1,1]],
    mark:[0,4,0],extent:15,grade:[-.22,.24,1.16,.21,.39]},
  watch:{
    name:'Lantern and moon',sky:0x92bbec,ground:0x271832,fill:.23,
    key:[0x8dcfff,3.25,[-.32,.43,-1]],rim:[0x508ad5,.56,[3,2,1]],
    mark:[0,1,2],extent:4,grade:[-.28,-.24,1.16,.25,.53]},
  shore:{
    name:'Morning mist',sky:0xd6eeff,ground:0x4d7878,fill:1.12,
    key:[0xffdfab,3.3,[.23,.24,-1]],rim:[0xffe1bf,.38,[2,3,1]],
    mark:[0,0,1],extent:8,grade:[-.35,.05,1.16,.22,.39]}
};

// Override only the instruments. Preserve the set, practicals and edit.
export const looks={
  portrait:['Soft portrait',0xffe6cc,2.2,[2,3,4],0x8bbaff,1.4,.98],
  side:['Side key',0xffbd8d,3.4,[-4,1,.8],0x80c6ff,1.5,.26],
  silhouette:['Silhouette',0xffdaad,4,[0,2,-4],0x84eaff,3,.08],
  fire:['Firelight',0xff872f,2.2,[1,-.4,2],0x96baff,.9,.25],
  storm:['Overcast',0xb7c7e8,1.3,[1,5,.2],0xacc6e5,.4,1.38],
  neon:['Neon',0xfe4383,3,[3,.4,1],0x24ebff,3,.28],
  submerged:['Underwater',0x3adcff,2.7,[1,5,1],0x3ea7ff,2.4,.37],
  ...Object.fromEntries(Object.entries(rigs).map(([id,r])=>[id,[r.name,...r.key,...r.rim.slice(0,2),r.fill]]))
};
function source(root,[color,power,dir],mark,extent){
  const lamp=new T.DirectionalLight(color,power);
  lamp.target.position.fromArray(mark);
  lamp.position.fromArray(dir).setLength(extent*2.5).add(lamp.target.position);
  root.add(lamp,lamp.target);
  return lamp;
}
export function illumination(scene,id){
  const {name,sky,ground,fill,key,rim,mark,extent,grade}=rigs[id];
  const group=new T.Group();
  const ambient=new T.HemisphereLight(sky,ground,fill);
  group.add(ambient);
  scene.add(group);
  const main=source(group,key,mark,extent);
  const edge=source(group,rim,mark,extent);
  // Approximate angular width by splitting the key's energy three ways.
  // Only the central light casts a shadow. Zero width keeps the original rig.
  const wings=[-1,1].map(sign=>({sign,lamp:source(group,key,mark,extent)}));
  const reference=new T.Group();
  scene.add(reference);
  reference.add(new T.HemisphereLight(0xffffff,0xbbbbbb,1.7));
  source(reference,[0xffffff,1.5,[3,4,5]],mark,extent);
  const shadow=main.shadow;
  Object.assign(shadow.camera,{left:-extent,right:extent,bottom:-extent,top:extent,
    near:.1,far:extent*5});
  shadow.camera.updateProjectionMatrix();
  shadow.mapSize.set(1024,1024);
  shadow.bias=-.00024;
  shadow.normalBias=extent*.0018;
  const practicals=[];
  const direction=new T.Vector3();
  return {name,group,mark,apply(neutral,controls){
    const custom=looks[controls.look];
    const [label,keyColor,power,pos,edgeColor,edgePower,ambientPower]=custom??
      [name,...key,...rim.slice(0,2),fill];
    direction.fromArray(pos).applyAxisAngle(new T.Vector3(0,1,0),controls.azimuth*Math.PI/180);
    main.position.copy(direction).setLength(extent*2.5).add(main.target.position);
    main.color.set(keyColor);
    main.color.r*=1+controls.temperature*.25;
    main.color.b*=1-controls.temperature*.32;
    edge.color.set(edgeColor);
    if(shadow.mapSize.x!==controls.resolution){
      shadow.map?.dispose();
      shadow.map=null;
      shadow.mapSize.setScalar(controls.resolution);
    }
    if(!practicals.length)scene.traverse(o=>{if(o.isPointLight)practicals.push([o,o.decay]);});
    for(const [lamp,decay] of practicals)lamp.decay=decay+controls.falloff;
    reference.visible=neutral;
    group.visible=!neutral;
    main.castShadow=controls.shadows&&!neutral;
    main.intensity=power*controls.key*(1-controls.diffusion*.42);
    const width=controls.spread??0;
    const split=.3*Math.min(1,width/15);
    for(const {sign,lamp} of wings){
      lamp.visible=width>0;
      if(!lamp.visible)continue;
      lamp.position.copy(direction).applyAxisAngle(new T.Vector3(0,1,0),sign*width*Math.PI/360)
        .setLength(extent*2.5).add(main.target.position);
      lamp.color.copy(main.color);
      lamp.intensity=main.intensity*split;
    }
    main.intensity*=1-2*split;
    edge.intensity=edgePower*controls.rim;
    ambient.intensity=ambientPower*controls.fill*(1-controls.negative)+power*.21*controls.diffusion;
    const [ev,warmth,contrast,bloom,vignette]=neutral?[0,0,1,.18,.42]:grade;
    return {name:neutral?'Reference':label,ev:ev+controls.ev,warmth:warmth+controls.warmth,
      contrast:contrast*controls.contrast,bloom:bloom*controls.bloom,vignette:vignette*controls.vignette,aperture:controls.aperture};
  }};
}

// Keep unlit strips, projected graphics, sky shells and particles out of
// shadow maps. The opaque geometry of the actors and sets receives the light.
export function shadowCasters(scene){
  scene.traverse(o=>{
    if(o.isMesh&&o.material.isMeshStandardMaterial&&!o.material.transparent){
      o.castShadow=true;
      o.receiveShadow=true;
    }
  });
}

export function halo(parent,color,size,x,y,z,opacity=.55,stretch=1){
  const m=new T.SpriteMaterial({map:glare(),color,transparent:true,opacity,
    depthWrite:false,blending:T.AdditiveBlending});
  const sprite=new T.Sprite(m);
  sprite.scale.set(size*stretch,size,1);
  sprite.position.set(x,y,z);
  parent.add(sprite);
  return sprite;
}
let falloff;
function glare(){
  if(falloff)return falloff;
  const c=document.createElement('canvas');
  c.width=c.height=128;
  const ctx=c.getContext('2d');
  const gradient=ctx.createRadialGradient(64,64,0,64,64,64);
  for(const [at,alpha] of [[0,1],[.08,.68],[.22,.34],[.48,.11],[1,0]])
    gradient.addColorStop(at,'rgba(255,255,255,'+alpha+')');
  ctx.fillStyle=gradient;
  ctx.fillRect(0,0,128,128);
  falloff=new T.CanvasTexture(c);
  return falloff;
}
