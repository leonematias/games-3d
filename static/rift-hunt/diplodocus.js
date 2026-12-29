import {dermis} from './microstructure.js';
import {sculpt} from './sauropod.js';
import * as T from 'three';
import {instantiate,loadTemplate,shortName} from '../medieval/rig.js';

const smooth=T.MathUtils.smoothstep;
function hide(texture,color){
  const mat=new T.MeshStandardMaterial({color,roughness:.62});
  mat.customProgramCacheKey=()=>'sauropod';
  mat.onBeforeCompile=shader=>{
    shader.uniforms.hide={value:texture};
    shader.vertexShader='\n#ifndef USE_SKINNING\nattribute vec3 pattern;\n#endif\nvarying vec3 rest,axis;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\naxis=normal;\n#ifdef USE_SKINNING\nrest=position;\n#else\nrest=pattern;\n#endif\n');
    shader.fragmentShader='varying vec3 rest,axis; uniform sampler2D hide;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`
        #include <color_fragment>
        vec3 w=pow(abs(normalize(axis)),vec3(4.));
        w/=max(.001,w.x+w.y+w.z);
        vec3 p=rest*.96;
        vec3 skin=texture2D(hide,p.zy).rgb*w.x+texture2D(hide,p.xy).rgb*w.z+texture2D(hide,p.xz).rgb*w.y;
        float grain=texture2D(hide,rest.zy*.52).r;
        float patches=sin(11.*rest.z+1.8*sin(7.*rest.y+rest.z)+3.*grain);
        float back=smoothstep(1.04,1.97,rest.y+.42*grain);
        float dark=back*smoothstep(.17,.92,patches+grain);
        vec3 tint=mix(vec3(1.16,1.04,.86),vec3(.46,.63,.73),back);
        tint=mix(tint,vec3(.12,.17,.25),.83*dark);
        diffuseColor.rgb*=mix(skin,vec3(dot(skin,vec3(.28,.58,.14))),.61)*tint*(1.45+grain*1.42);
        float line=sin(rest.z*22.+grain*2.);
        float spots=smoothstep(.62,1.,line)*(1.-smoothstep(.025,.098,abs(rest.y-1.69-.11*patches)));
        diffuseColor.rgb+=vec3(.14,.093,.044)*spots;
        diffuseColor.rgb*=.25+.75*smoothstep(.04,1.56,rest.y);
      `);
    dermis(shader,'rest','axis',1.43);
  };
  return mat;
}

export async function diplodocus(scene,forest,animals){
  const [template,skin]=await Promise.all([loadTemplate('diplodocus'),
    (forest.hideTexture??new T.TextureLoader().loadAsync('/games-3d/static/rift-hunt/hide.jpg'))]);
  skin.wrapS=skin.wrapT=T.RepeatWrapping;skin.colorSpace=T.SRGBColorSpace;
  for(const clip of template.clips)clip.tracks=clip.tracks.filter(track=>
    track.name.endsWith('.quaternion')||shortName(track.name)==='Hips.position');
  // Tuck the open shoulder seams of the stock legs into the rounded
  // replacement neck. Only the high, forward edge of each arm is affected.
  let shoulders;
  template.scene.traverse(m=>{
    if(m.name!=='Body_4')return;
    const g=shoulders=m.geometry.clone(),p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const seam=smooth(y,1.02,1.43)*smooth(z,.87,1.12);
      p.setXYZ(i,x*(1-.48*seam),y+.065*seam,z-.24*seam);
    }
    g.computeVertexNormals();
  });
  const rigs=animals.map((a,i)=>{
    const rig=instantiate(template),body=hide(skin,[0xd5cab9,0xaac6bd,0xe6b793][i]);
    rig.model.traverse(m=>{
      if(!m.isMesh)return;
      if(m.name==='Body_4')m.geometry=shoulders;
      if(/sauropod/.test(m.name)){m.visible=false;return;}
      if(m.material.map)m.material=body;
      m.receiveShadow=true;
    });
    rig.model.scale.setScalar(a.scale);
    const pose=sculpt(rig,body);
    forest.applyLight(rig.model);scene.add(rig.model);
    const actions=['walk','idle','eat_high'].map(name=>{
      const action=rig.actions.get(name);action.play();action.paused=true;return action;
    });
    const feet=['FrontLeftToe','HindRightToe','FrontRightToe','HindLeftToe'].map(name=>rig.bones.get(name));
    return {rig,actions,pose,feet,lastBite:-1,lastStep:-1};
  });

  return (s,audio,contact)=>{
    const t=s.time;
    let look=0;
    for(const [i,a] of animals.entries()){
      const actor=rigs[i],{rig,actions}=actor;
      const dx=a.x-s.p.x,dz=a.z-s.p.z,d=Math.hypot(dx,dz);
      rig.model.visible=d<(forest.herdRange??54);
      if(!rig.model.visible)continue;
      const h=forest.ground(a.x,a.z);
      rig.model.position.set(a.x,h-.018,a.z);
      rig.model.rotation.y=a.yaw;
      const cycle=a.travel/(2.11*a.scale);
      const weights=[a.walk,1-a.walk-a.feed,a.feed];
      for(let j=0;j<3;j++){
        const action=actions[j],duration=action.getClip().duration;
        action.time=j===0?cycle%1*duration:(t+i*1.7)%duration;
        action.setEffectiveWeight(weights[j]);
      }
      rig.mixer.update(0);
      // A small forward pull on each bite, followed by a few chews.
      const bite=t*.54+i*.8,chew=Math.max(0,Math.sin(2*Math.PI*bite));
      const muzzle=actor.pose(t+1.47*i,a.feed,chew);
      if(d<32&&a.feed>.68&&Math.floor(bite)!==actor.lastBite){
        actor.lastBite=Math.floor(bite);
        forest.reactions.browse(muzzle.x,muzzle.y,muzzle.z,t);
      }
      if(d<36){
        contact?.add(a.x,a.z,a.yaw,3.46*a.scale,6.4*a.scale,.45);
        for(const foot of actor.feet){
          const e=foot.matrixWorld.elements;
          const planted=1-smooth(e[13]-forest.ground(e[12],e[14]),.31*a.scale,1.19*a.scale);
          contact?.add(e[12],e[14],a.yaw,1.46*a.scale,1.65*a.scale,.76*planted);
        }
      }
      const step=Math.floor(cycle*2);
      if(step!==actor.lastStep&&a.walk>.4&&d<26){
        audio?.herdStep(a,s);
        const foot=actor.feet.reduce((a,b)=>a.matrixWorld.elements[13]<b.matrixWorld.elements[13]?a:b);
        if(foot&&actor.lastStep>=0)forest.reactions.giant(foot.matrixWorld.elements,t,a.scale);
      }
      actor.lastStep=step;
      const front=(dx*Math.sin(s.p.yaw)-dz*Math.cos(s.p.yaw))/Math.max(.1,d);
      look=Math.max(look,smooth(front,.16,.91)*(1-smooth(d,23,44))*(1-smooth(s.p.z,83,91))*
        Math.atan2(2.38*a.scale,Math.max(7,d)));
    }
    return look;
  };
}
