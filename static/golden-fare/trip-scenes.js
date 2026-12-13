import * as T from 'three';
import {box,rail,batch} from './mesh-parts.js';
import {group,palette,matte,boards,plaque,cyl,hoop,ball,interior,luggage,item,reel} from './trip-art.js';
import {names,portals,berths,origin,worldAt,service,pierHeight,options,scopePoints,marks,
  has,passed,tag,landmarks,captain} from './transit-jobs.js';

// Keep the original articulated end cars, bogies and hull. During these
// missions only, open the centre coach and replace the sealed upper deck.
function cutaway(model,test){
  const clean=[];
  model.traverse(o=>{
    if(!o.isMesh)return;
    const orig=o.material,depth=o.customDepthMaterial;
    const cut=mat=>{
      mat.customProgramCacheKey=()=>test;
      mat.onBeforeCompile=shader=>{
        shader.vertexShader='varying vec3 section;\n'+shader.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\n section='+ (o.isSkinnedMesh?'position':'(modelMatrix*vec4(position,1.)).xyz')+';');
        shader.fragmentShader='varying vec3 section;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',
          '#include <clipping_planes_fragment>\n if('+test+') discard;');
      };
      return mat;
    };
    o.material=cut(orig.clone());o.customDepthMaterial=cut(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking}));
    if(o.isSkinnedMesh&&/glazing/i.test(orig.name))o.material.color.set('#445969');
    clean.push(()=>{o.material.dispose();o.customDepthMaterial.dispose();o.material=orig;o.customDepthMaterial=depth;});
  });
  return ()=>clean.forEach(f=>f());
}
function doorway(g,P,z){
  const d=portals[z],frame=group(g,d.x,d.y,d.z);
  frame.rotation.y=Math.PI+d.yaw;
  if(z==='archive'){
    // Small entrance pavilion on the library gardens.
    box(frame,P.blue,0,2.24,-2.36,6.02,4.48,2.97);
    box(frame,P.cream,0,4.57,-2.1,6.34,.18,3.65);
    for(const a of [-1,1]){
      box(frame,P.ink,2.16*a,1.52,-.86,.91,2.23,.051);
      for(const x of [1.54,2.83])cyl(frame,P.cream,x*a,1.98,-.65,.122,4.01);
    }
    plaque(frame,'⚓',.9,.78,0,3.92,-.82);
  }
  box(frame,P.ink,0,1.47,-1.05,2.6,2.95,.76);
  for(const s of [-1,1]){
    box(frame,P.wood,s*.58,1.43,-.65,1.13,2.82,.05);
    box(frame,P.blue,s*.58,1.66,-.60,.87,1.65,.04);
    box(frame,P.brass,s*.1,1.3,-.5,.06,.5,.09);
    box(frame,P.brass,s*1.27,1.45,-.63,.11,2.94,.12);
  }
  box(frame,P.ink,0,3.04,-.29,4,.56,1.6);
  plaque(frame,names[z],3.93,.54,0,3.04,.526);
  for(let i=-7;i<=7;i++)ball(frame,P.light,i*.23,2.73,.41,.035);
}
function coach(m,root,P,riders){
  const g=group(root),doors=[],paint=matte('#eeeae1'),red=matte('#ba1933');
  box(g,P.ink,0,-.09,0,9.2,.18,2.63);
  box(g,paint,0,2.47,0,9.2,.21,2.73);
  for(const s of [-1,1]){
    box(g,P.light,0,2.347,.69*s,8.88,.034,.065);
    box(g,P.brass,0,.005,.54*s,8.7,.008,.023);
    box(g,P.mint,s*4.48,1.16,0,.14,2.36,2.6);
    box(g,P.ink,s*4.39,1.05,0,.045,2.10,1);
    plaque(g,'NORTHLINE',1.24,.19,s*4.35,2.18,0).rotation.y=-s*Math.PI/2;
    for(const [center,w] of s<0?[[0,9.19]]:[[-2.68,3.82],[2.68,3.82]]){
      box(g,paint,center,.41,1.31*s,w,.86,.096);
      box(g,P.cream,center,.85,1.31*s,w,.076,.102);
      box(g,P.ink,center,2.2,1.31*s,w,.34,.099);
      for(let x=center-w/2;x<=center+w/2;x+=1.3)box(g,P.ink,x,1.44,1.31*s,.061,1.18,.098);
      box(g,P.wood,center,.4,s*.986,w-.41,.11,.53);
      box(g,P.blue,center,.49,s*.986,w-.48,.11,.48);
      box(g,P.blue,center,.73,s*1.205,w-.42,.41,.08);
      rail(g,P.brass,[center-w/2+.15,2.1,s*.62],[center+w/2-.15,2.1,s*.62],.022);
      for(let j=-1;j<=1;j++)hoop(g,P.cream,center+j*.97,1.99,s*.62,.1,.014);
    }
    plaque(g,'NORTHLINE   •   02',1.59,.25,s*3.38,.49,1.363,'#ede7db','#8e1630');
    const d=group(root,0,0,1.39);doors.push([d,s]);
    box(d,red,0,.46,0,.77,.94,.056);
    for(const a of [-1,1])box(d,P.ink,a*.367,1.51,0,.05,1.18,.06);
    box(d,red,0,2.19,0,.78,.32,.06);
    batch(d);
  }
  const plate=box(root,P.brass,0,-.043,2.11,1.54,.069,1.76);
  for(const [i,x] of [-3.4,1.62,3.15].entries()){
    const person=riders[i].clone();person.visible=true;person.position.set(x,.6,.92);root.add(person);
  }
  if(m.id==='switch')options.tag.forEach(([x,z],i)=>{
    luggage(group(g,x,.738,z),P);
    plaque(g,tag(m,i),1.18,.26,x,1.87,z-.35);
  });
  batch(g);
  return ()=>{
    const run=service('train',m.time);
    for(const [d,s] of doors)d.position.x=s*(run.docked?1.13:.39);
    plate.visible=run.docked;
  };
}
function quay(g,P,i,solid){
  const x=berths.ferry[i].x,s=i?1:-1,z=i?-281:-151,length=i?37:21;
  for(let j=0;j<8;j++){
    const y=pierHeight((j+.5)*.33);
    box(g,P.wood,x,y-.12,z+s*(j+.5)*.33,3.3,.24,.332);
    box(g,P.brass,x,y+.003,z+s*(j+.05)*.33,3.28,.008,.03);
  }
  const mid=z+s*(length+2.64)/2;
  box(g,P.wood,x,1.5,mid,3.3,.4,length-2.63);
  for(let j=3;j<length;j+=.47)box(g,P.ink,x,1.702,z+j*s,3.3,.004,.012);
  for(const a of [-1,1]){
    const u=x+a*1.61;
    for(let k=3;k<length;k+=3.3)cyl(g,P.ink,u,-.25,z+s*k,.08,5.94);
    box(g,P.cream,u,2.69,mid,.09,.085,length-2.64);
    box(g,P.mint,u,2.2,mid,.06,.06,length-2.64);
    solid(u,1.74,mid,.16,1.99,length-2.64);
    cyl(g,P.mint,u,2.88,z+s*3.3,.09,3.64);
  }
  plaque(g,i?'TO HARBOR':'TO DOWNTOWN',3.3,.57,x,4.33,z+s*3.3).rotation.y=i?Math.PI:0;
}
function passengerDeck(m,root,P,riders){
  const g=group(root),ramps=[];
  box(g,P.cream,0,-.36,0,21,.71,8.36);
  boards(g,20.78,8.17,0);
  for(const s of [-1,1])box(g,P.brass,0,.006,s*3.84,20.38,.008,.03);
  for(const s of [-1,1]){
    for(const end of [-1,1]){
      const x=end*5.77;
      box(g,P.cream,x,.31,s*4.108,9.26,.61,.13);
      for(let j=2;j<=10;j++)cyl(g,P.blue,j*end,.80,s*4.108,.035,.47);
      box(g,P.wood,x,1.034,s*4.108,9.27,.078,.113);
      hoop(g,P.red,x,.7,s*4,.305,.071);
      for(let k=0;k<4;k++)ball(g,P.cream,x+.305*Math.sin(k*Math.PI/2),.7+.305*Math.cos(k*Math.PI/2),s*4,.076);
    }
    box(g,P.cream,s*10.32,.51,0,.11,1.03,8.24);
    plaque(g,'S A N   P A L O M A',6,.45,5,-.33,s*4.2).rotation.y=s>0?0:Math.PI;
    const ramp=group(root,0,0,s*4);ramps.push([s,ramp]);
    box(ramp,P.blue,0,-.042,1.05*s,2.18,.097,2.1);
    for(let j=0;j<11;j++)box(ramp,P.brass,0,.009,j*.19*s,2.13,.016,.033);
    for(const x of [-6.65,6.65])cyl(g,P.cream,x,1.68,s*3.92,.072,3.39);
    box(g,P.blue,0,3.36,3.88*s,13.55,.14,.23);
    for(let j=-5;j<=5;j++)ball(g,P.light,j,3.25,s*3.88,.045);
    batch(ramp);
  }
  for(const s of [-1,1]){
    const x=3.4*s;
    for(const dx of [-.86,.86])box(g,P.blue,x+dx,.24,3.05,.08,.48,.47);
    box(g,P.wood,x,.48,3.1,2.6,.10,.59);
    for(let j=0;j<4;j++)box(g,P.mint,x,.59+j*.105,3.4,2.52,.084,.057);
    for(let j=0;j<(s>0?2:1);j++){
      const guest=riders[s<0?2:j].clone();guest.visible=true;
      guest.position.set(x-.55+j*.87,.604,3.02);root.add(guest);
    }
    for(let j=-3;j<=3;j++){
      box(g,P.cream,3.5+j*.64,4.16,1.99*s,.064,1.11,.09);
      if(j%2)cyl(g,P.light,j*1.8,3.35,s*1.46,.2,.132);
    }
  }
  box(g,P.cream,0,3.52,0,13.73,.23,8.12);
  box(g,P.blue,3.5,4.12,0,4.8,1.27,3.96);
  box(g,P.cream,3.5,4.79,0,5.07,.18,4.1);
  for(const x of [-4,-2]){
    cyl(g,P.wine,x,4.24,0,.61,1.47);cyl(g,P.ink,x,4.94,0,.63,.28);
  }
  const bell=group(root,-8,2,0);
  for(const s of [-1,1])cyl(g,P.blue,-8,1,.49*s,.05,2.02);
  box(g,P.wood,-8,2,0,.14,.14,1.14);
  ball(bell,P.brass,0,-.19,0,.21);
  cyl(bell,P.brass,0,-.38,0,.207,.39,.34);
  hoop(bell,P.brass,0,-.57,0,.34,.032).rotation.x=Math.PI/2;
  const clapper=ball(bell,P.ink,0,-.64,0,.077);
  const flag=group(root,5,1,0);
  if(m.id==='express')reel(flag,P,0);
  else{
    options.shields.forEach(([x,z],i)=>{
      cyl(g,P.blue,x,.64,z,.059,1.32);
      plaque(g,marks[i],1.21,.62,x,1.32,z+.09,'#975721','#ffe4a1');
    });
    scopePoints.forEach(([x,z],i)=>{
      cyl(g,P.ink,x,.59,z,.07,1.19);
      const dir=[Math.PI/2,Math.PI,0][i],scope=group(g,x,1.27,z);scope.rotation.y=dir;
      for(const s of [-1,1]){
        cyl(scope,P.brass,s*.095,0,0,.088,.47,.066).rotation.x=Math.PI/2;
        cyl(scope,P.blue,s*.095,0,.24,.075,.01).rotation.x=Math.PI/2;
      }
      plaque(scope,landmarks[i],1.01,.27,0,-.39,-.101).rotation.y=Math.PI;
    });
  }
  batch(g);
  return ()=>{
    const run=service('ferry',m.time);
    for(const [s,r] of ramps){
      const down=run.docked&&s===(run.stop?-1:1);
      r.scale.z=down?1:.49;r.rotation.x=down?0:-s*Math.PI/2;
    }
    clapper.visible=m.id==='express'||passed(m,'install');
    const t=m.time-(m.show??-1000);
    bell.rotation.z=.88*Math.sin(8*t)*Math.exp(-.7*t);
    flag.visible=m.stage==='projectionist';
  };
}
export function tripScene(m,scene,root,g,bay,riders,solid){
  const P=palette(),zones=[],kit=new Map(),reset=[];
  for(const z of Object.keys(portals).filter(z=>has(m,z))){
    doorway(g,P,z);
    const d=portals[z],archive=z==='archive';
    solid(d.x,1.62,d.z+(archive?-2.25:1.15),archive?6.05:2.66,3.17,archive?3.22:1);
    const room=group(root),tick=[];
    interior(m,room,z,P,tick,riders);
    zones.push([z,room,()=>tick.forEach(f=>f())]);
  }
  if(has(m,'train0')){
    const cabin=group(root);zones.push(['train',cabin,coach(m,cabin,P,riders)]);
    reset.push(cutaway(scene.getObjectByName('Northline elevated train'),'abs(section.x)<4.52 && section.y>.69'));
  }
  if(has(m,'ferry0')){
    for(const i of [0,1])quay(g,P,i,solid);
    const deck=group(root);zones.push(['ferry',deck,passengerDeck(m,deck,P,riders)]);
    reset.push(cutaway(bay.ferry,'section.y>1.48'));
  }
  let carrying=null,companion;
  return {
    camera(p){
      if(m.scenic&&['ferry','train'].includes(m.zone)){
        const o=origin(m),ferry=m.zone==='ferry';
        const x=o.x+(ferry?20:-17),z=o.z+(ferry?16:18);
        return {x,z,y:o.y+(ferry?9:7),yaw:Math.atan2(o.x-x,z-o.z),pitch:ferry?-.295:-.24,fov:58};
      }
      if(m.zone==='ferry'&&m.time-m.lookTime<2.3){
        const [x,z]=[[72,-210],[0,-330],[-51,-105]][m.look];
        return {x:p.x,y:7.48,z:p.z,yaw:Math.atan2(x-p.x,p.z-z),pitch:.045,fov:43};
      }
      if(m.zone==='backstage'&&m.time-m.show<3.5){
        const o=origin(m);
        return {x:o.x,y:o.y+1.6,z:o.z-9,yaw:.57*Math.sin((m.time-m.show)*1.6),pitch:.24,fov:66};
      }
      if(m.zone==='booth'&&m.time-m.show<5){
        const o=origin(m);return {x:o.x,y:o.y+2.3,z:o.z-2,yaw:0,pitch:0,fov:50};
      }
    },
    draw(p,dt,people){
      for(const [kind,node,update] of zones){
        node.visible=!portals[kind]||m.zone===kind;
        if(!node.visible)continue;
        const o=origin(m,kind);node.position.set(o.x,o.y,o.z);node.rotation.y=o.yaw;update();
      }
      if(carrying)carrying.visible=false;
      if(p&&m.held){
        const key=m.held+(passed(m,'swap')?'2':'')+(m.held==='film case'?Number(passed(m,'projectionist'))+Number(passed(m,'reel')):'');
        if(!kit.has(key)){
          const part=group(root);item(part,P,m.held,m);batch(part);kit.set(key,part);
        }
        carrying=kit.get(key);carrying.visible=true;
        const actor=scene.getObjectByName('Driver on foot');
        actor.getObjectByName('mixamorigRightHand').getWorldPosition(carrying.position);
        carrying.rotation.y=actor.rotation.y+Math.PI/2;
      }
      const zone=m.zone;
      let guide;
      if(zone==='train'&&m.id==='switch')guide={...worldAt(origin(m),4.03,0),yaw:-Math.PI/2};
      if(zone==='ferry'&&m.id==='express')guide={...worldAt(origin(m),5.38,0),yaw:origin(m).yaw-Math.PI/2};
      if(zone==='hall'||zone==='studio')guide=worldAt(origin(m),0,-7.02);
      if(zone==='school')guide=worldAt(origin(m),4*m.room-4,-7.04);
      if(m.id==='bay'&&passed(m,'ring')&&p){
        companion??={...captain,yaw:Math.PI};
        companion.motion=m.stage==='return'?'idle':'wave';
        if(m.stage==='return'){
          const dx=p.x-companion.x,dz=p.z-companion.z,d=Math.hypot(dx,dz);
          if(d>1.45){
            companion.motion=d>3?'run':'walk';
            const f=Math.min((d-1.45)/d,dt*7);
            companion.x+=f*dx;companion.z+=f*dz;companion.yaw=Math.atan2(dx,dz);
          }
        }
        guide=companion;
      }
      people.guideAt(guide,m.id==='bay'?0:2,m.time);
    },
    dispose(){for(const f of reset)f();}
  };
}
