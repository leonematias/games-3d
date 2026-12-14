import * as T from 'three';
import {portraits,sculpt} from './sculpt.js';
import {surface,pigment,bell} from './surface.js';
import {headset} from './headset.js';
import {hair} from './groom.js';
import {eyes} from './eyes.js';
import {mouth} from './mouth.js';

// Attach to a private actor's head in bind space. No original buffers,
// materials or skeleton weights are needed to construct the portrait.
export function portraitFace(root,id,head,finish){
  if(!portraits[id])return null;
  const p={...portraits[id],finish};
  const hidden=[];
  let hat,hatRest,oldHeadset;
  let inverse,neckBind,chestBind;
  const chest=root.getObjectByName("mixamorigSpine2");
  const neck=root.getObjectByName("mixamorigNeck");
  root.traverse(node=>{
    if(!node.isMesh)return;
    const name=node.material?.name??'';
    const chin=id==='sailor-ewa'?'skin_head':'skin_kit_2';
    const skull=id==='farmer-aldous'?'skin_head':'skin_kit_1';
    if(name===skull){
      const i=node.skeleton?.bones.indexOf(head);
      if(i>=0){
        inverse=node.skeleton.boneInverses[i];
        chestBind=node.skeleton.boneInverses[node.skeleton.bones.indexOf(chest)];
        neckBind=node.skeleton.boneInverses[node.skeleton.bones.indexOf(neck)];
      }
    }
    if(name==='cloth_headset')oldHeadset=node;
    if(name==='cloth_wide_brim_hat'){
      hat=node.geometry.attributes.position;
      hatRest=hat.clone();
    }
    if(name===skull||name==='skin_neck'||name==='cloth_hair_short'||(id!=='farmer-aldous'&&name===chin)||/^(eye_|face_brows|face_lashes)/.test(name))
      hidden.push(node);
  });
  if(!inverse||!neckBind||!chestBind)return null;
  const group=new T.Group();
  group.name='cinematic_portrait';
  group.matrixAutoUpdate=false;
  group.matrix.copy(inverse).multiply(new T.Matrix4().makeTranslation(...p.origin.map(x=>x*.001)))
    .multiply(new T.Matrix4().makeScale(...p.scale.map(x=>x*.001)));
  const throat=new T.Group();
  throat.name='portrait_neck';
  throat.matrixAutoUpdate=false;
  throat.matrix.copy(neckBind).multiply(new T.Matrix4().makeTranslation(...p.origin.map(x=>x*.001)))
    .multiply(new T.Matrix4().makeScale(.001,.001,.001));
  // Keep the normal seam under the hair. The paired muscles run from
  // behind the ears to the collarbone. Shade contact under jaw and collar.
  const form=surface(throat,'throat',96,36,pigment(p.skin));
  form.plot((u,v)=>{
    const angle=(u-.5)*Math.PI*2;
    const a=Math.abs(angle);
    const tendon=3.1*bell((a-.32-1.65*v)/.29)*Math.sin(v*Math.PI);
    const voiceBox=(p.age===1?4:2)*bell(a/.33)*bell((v-.39)/.14);
    const r=43+p.jaw+29*Math.pow(1-v,3)+12*v*v+tendon+voiceBox;
    const tone=(.77-.31*v)*(1-.48*bell((v-.22)/.13)-.34*bell((v-.62)/.18));
    return [r*Math.sin(angle),-193+175*v,-121+24*v+r*1.06*Math.cos(angle),
      tone,tone*.87,tone*.85];
  });
  neck.add(throat);
  const wardrobe=new T.Group();
  wardrobe.matrixAutoUpdate=false;
  wardrobe.matrix.copy(chestBind).multiply(new T.Matrix4().makeTranslation(...p.origin.map(x=>x*.001)))
    .multiply(new T.Matrix4().makeScale(.001,.001,.001));
  chest.add(wardrobe);
  // Bridge the different costume openings without touching a torso mesh.
  if(id==='field-medic-noor'||id==='farmer-aldous'){
    const sea=id==='farmer-aldous';
    const band=surface(wardrobe,'collar',88,24,pigment(sea?0x682e27:0x283844,.77));
    band.obj.material.side=T.DoubleSide;
    band.plot((u,v)=>{
      const a=u*Math.PI*2;
      const ripple=sea?Math.sin(v*19+Math.sin(a*3)*1.8+a):0;
      const r=sea ? 88+32*(1-v)**3+3*ripple:80+35*(1-v)**4;
      const fall=sea?24*Math.cos(a)+6*Math.sin(a*2):14*Math.cos(a);
      const tone=sea ? .82+.21*ripple:((v>.8&&v<.92)?1.9:.85);
      return [r*Math.sin(a),-184+77*v-fall,-108+r*1.16*Math.cos(a),tone];
    });
    const seam=surface(wardrobe,'collar_edge',88,4,pigment(sea?0x783c30:0x4a596a));
    seam.plot((u,v)=>{
      const a=u*Math.PI*2;
      const r=(sea?88+3*Math.sin(19+Math.sin(a*3)*1.8+a):80)-v*46;
      const fall=sea?24*Math.cos(a)+6*Math.sin(a*2):14*Math.cos(a);
      return [r*Math.sin(a),-107-fall-v*v*27,-108+r*1.16*Math.cos(a),1-v*.7];
    });
  }
  const apply=[sculpt(group,p),eyes(group,p),mouth(group,p)];
  const gear=oldHeadset?headset(group):null;
  hair(group,p);
  head.add(group);
  let previous=false;
  return (state,hideHeadwear)=>{
    if(gear){
      gear.visible=!hideHeadwear;
      oldHeadset.visible=!state&&!hideHeadwear;
    }
    wardrobe.visible=throat.visible=group.visible=!!state;
    if(hat&&previous!==!!state){
      for(let i=0;i<hat.count;i++)hat.setY(i,hatRest.getY(i)+(state ? .017:0));
      hat.needsUpdate=true;
      previous=!!state;
    }
    for(const node of hidden)node.visible=!state;
    if(state)for(const draw of apply)draw(state);
  };
}
