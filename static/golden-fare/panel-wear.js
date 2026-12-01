import {cabSpecs} from './cab-specs.js';
import * as T from 'three';
import {canvasTexture} from './city.js';

const channels=3,clean=new T.Vector4(0,0,0,0);
function makeScuff(){
  return canvasTexture(512,256,ctx=>{
    let state=238991;
    const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
    // Primer islands have a softer edge than the thin bright metal gouges.
    for(let i=0;i<260;i++){
      const x=(rand()+rand())*231+20,y=(rand()+rand())*78+49;
      const w=3+rand()*49,h=.4+rand()*2.7;
      ctx.fillStyle='rgba(89,80,69,'+(.12+rand()*.45)+')';
      ctx.beginPath();ctx.ellipse(x,y,w,h,.08*(rand()-.5),0,2*Math.PI);ctx.fill();
    }
    for(let i=0;i<37;i++){
      const x=108+(rand()+rand())*117,y=72+(rand()+rand())*52,w=5+rand()*30,h=1.6+rand()*3.9;
      ctx.fillStyle=rand()<.6?'rgba(149,141,127,.68)':'rgba(65,68,66,.62)';
      ctx.beginPath();ctx.moveTo(x-w,y);ctx.lineTo(x+w*.24,y-h);ctx.lineTo(x+w,y-h*.46);
      ctx.lineTo(x+w*.48,y+h*.57);ctx.lineTo(x-w*.21,y+h);ctx.closePath();ctx.fill();
    }
    for(let i=0;i<47;i++){
      const x=rand()*260,y=40+(rand()+rand())*85,len=12+rand()*Math.min(230,503-x),rise=(rand()-.32)*39;
      for(let k=0;k<2;k++){
        ctx.strokeStyle=k?'rgba(189,179,160,.68)':'rgba(59,56,48,.69)';
        ctx.lineWidth=k?.6+rand()*1.25:1.9+rand()*1.5;ctx.lineCap='round';ctx.beginPath();
        ctx.moveTo(x,y+k*.85);ctx.quadraticCurveTo(x+len*.42,y+rise*.21+k*.85,x+len,y+rise+k*.85);ctx.stroke();
      }
    }
  });
}
function coat(material,texture,instanced,stains){
  const uniforms=Array.from({length:channels},()=>({value:new T.Vector4(0,0,0,0)}));
  const old=material.onBeforeCompile.bind(material),cache=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>cache+'-local-impact-'+instanced+'-'+Boolean(stains);
  material.onBeforeCompile=(shader,renderer)=>{
    old(shader,renderer);shader.uniforms.scuffAtlas={value:texture};
    if(stains){shader.uniforms.leftStain=stains[0];shader.uniforms.rightStain=stains[1];}
    const flow=[],decl=[],bands=[],dents=[];
    for(let i=0;i<channels;i++){
      const a='abrasion'+i,v='vAbrasion'+i;
      decl.push('varying vec4 '+v+';');
      flow.push((instanced?'attribute':'uniform')+' vec4 '+a+';');
      if(!instanced)shader.uniforms[a]=uniforms[i];
      bands.push('if('+v+'.w>0.){scrape(localPanel,'+v+',layer);}');
      dents.push(v+'='+a+'; if('+a+'.w>0.){depress(transformed,'+a+',panelMask);}');
    }
    shader.vertexShader=decl.join('\n')+'\n'+flow.join('\n')+`
      varying vec3 localPanel;
      void depress(inout vec3 p,vec4 a,float mask){
        vec2 normalDir=vec2(sin(a.z),cos(a.z)),delta=p.xz-a.xy;
        vec2 t=vec2(normalDir.y,-normalDir.x);
        float radius=length(vec3(dot(t,delta)*1.55,(p.y-.68)*3.25,dot(normalDir,delta)*2.3));
        p.xz-=normalDir*(1.-smoothstep(0.,.70+.30*a.w,radius))*a.w*.095*mask;
      }
    `+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n localPanel=position; float panelMask='+(instanced?'1.-smoothstep(.035,.09,abs(finish.y-.4))':'1.')+';\n'+dents.join('\n'));
    const transfer=stains?`vec4 stain=localPanel.x<0.?leftStain:rightStain;
      vec2 track=vec2(localPanel.z/3.1+.5,(localPanel.y-.66)/.48+.5);
      if(stain.w>0. && abs(localPanel.x)>.65 && all(greaterThan(track,vec2(0.))) && all(lessThan(track,vec2(1.)))){
        float drag=texture2D(scuffAtlas,track).a*stain.w;
        layer.rgb=mix(layer.rgb,stain.rgb,drag);layer.a=max(layer.a,drag);
      }`:'';
    shader.fragmentShader=(stains?'uniform vec4 leftStain,rightStain;\n':'')+decl.join('\n')+`
      varying vec3 localPanel;
      uniform sampler2D scuffAtlas;
      void scrape(vec3 p,vec4 a,inout vec4 layer){
        vec2 n=vec2(sin(a.z),cos(a.z)),delta=p.xz-a.xy,t=vec2(n.y,-n.x);
        vec2 uv=vec2(dot(delta,t)/(.62+1.35*a.w)+.5,(p.y-.68)/(.25+.48*a.w)+.5);
        if(min(uv.x,uv.y)<0.||max(uv.x,uv.y)>1.)return;
        vec4 s=texture2D(scuffAtlas,uv);
        float weight=s.a*(.46+.54*a.w)*(1.-smoothstep(.23,.86,abs(dot(delta,n))));
        layer.rgb=mix(layer.rgb,s.rgb,weight);layer.a=max(layer.a,weight);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',
      '#include <color_fragment>\n vec4 layer=vec4(diffuseColor.rgb,0.); '+bands.join('\n')+transfer+
      '\n diffuseColor.rgb=mix(diffuseColor.rgb,layer.rgb,'+(instanced?'1.-smoothstep(.035,.09,abs(bodyFinish.y-.4))':'1.')+');')
      .replace('#include <lights_physical_fragment>','roughnessFactor=mix(roughnessFactor,.79,layer.a);\n#include <lights_physical_fragment>');
  };
  material.needsUpdate=true;return uniforms;
}
export function panelWear(cabPaint,variants,capacity,busPaints){
  const stains=[0,1].map(()=>({value:new T.Vector4()})),color=new T.Color();
  const texture=makeScuff(),cabSlots=coat(cabPaint,texture,false,stains);
  const busSlots=new Map();
  for(const [coach,material] of busPaints)busSlots.set(coach,coat(material,texture,false));
  const fleetSlots=variants.map(v=>{
    coat(v.shell.material,texture,true);
    return Array.from({length:channels},(_,i)=>{
      const attr=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4);
      attr.setUsage(T.DynamicDrawUsage);v.shell.geometry.setAttribute('abrasion'+i,attr);return attr;
    });
  });
  let scars=new WeakMap(),contacts=new WeakMap();
  function mark(car,e,sign,damage){
    const co=Math.cos(car.yaw),si=Math.sin(car.yaw),dx=e.x-car.x,dz=e.z-car.z;
    const x=dx*co+dz*si,z=-dx*si+dz*co,nx=sign*(e.nx*co+e.nz*si),nz=sign*(-e.nx*si+e.nz*co);
    let slots=scars.get(car);if(!slots){slots=[];scars.set(car,slots);}
    let hit=slots.find(v=>Math.hypot(v.x-x,v.y-z)<.46&&Math.cos(v.z-Math.atan2(nx,nz))>.67);
    if(!hit){if(slots.length===channels)slots.shift();hit=new T.Vector4(x,z,Math.atan2(nx,nz),0);slots.push(hit);}
    hit.w=Math.min(1,hit.w+damage*cabSpecs(car.model??car.sport).impactWear);
  }
  return {
    impact(e,time){
      const severity=e.wearSpeed??e.strength;
      if(severity<2.1)return;
      let pairs=contacts.get(e.a);if(!pairs){pairs=new WeakMap();contacts.set(e.a,pairs);}
      // Several solver passes can report the same blow. Add its peak once,
      // then let a later strike deepen the existing dent on the same panel.
      const contact=pairs.get(e.b),previous=contact&&time-contact.time<.30?contact.peak:0;
      const dose=Math.min(1,.15+severity*.079);
      pairs.set(e.b,{time,peak:Math.max(previous,dose)});
      if(dose<=previous)return;
      mark(e.a,e,e.kind==='vehicle'?1:-1,dose-previous);
      if(e.kind==='vehicle')mark(e.b,e,-1,dose-previous);
      return dose-previous;
    },
    cab(car,bodywork){
      for(let side=0;side<2;side++){
        color.setHex(bodywork?.stains[side]??0x92908b);
        stains[side].value.set(color.r,color.g,color.b,bodywork?.levels[4+side]??0);
      }
      const hits=scars.get(car);cabSlots.forEach((s,i)=>s.value.copy(hits?.[i]??clean));},
    bus(car){const hits=scars.get(car);busSlots.get(car)?.forEach((s,i)=>s.value.copy(hits?.[i]??clean));},
    fleet(car,index,slot){const hits=scars.get(car);fleetSlots[slot].forEach((attr,i)=>{
      const p=hits?.[i]??clean;attr.setXYZW(index,p.x,p.y,p.z,p.w);
    });},
    finish(){for(const group of fleetSlots)for(const a of group)a.needsUpdate=true;},
    saved(car){return (scars.get(car)??[]).map(v=>v.toArray());},
    restore(car,marks){scars.set(car,marks.filter(a=>Array.isArray(a)&&a.length===4&&a.every(Number.isFinite)).slice(-channels).map(a=>new T.Vector4(...a)));},
    repair(car){scars.delete(car);contacts.delete(car);},
    reset(){scars=new WeakMap();contacts=new WeakMap();}
  };
}
