import * as THREE from 'three';

export const DEFENSE_TYPES={
 gun:{name:'Machine-gun turret',cost:100,hp:240,range:29,description:'29 m • single-target fire'},
 flame:{name:'Flame turret',cost:140,hp:280,range:13,description:'13 m • burns clustered bugs'},
 fence:{name:'Slowing fence',cost:80,hp:320,range:8,description:'8 m field • slows nearby bugs'},
};
export const DIRECTIONS=['NW','NE','SW','SE'];
const names={small:'Skitters',medium:'Reavers',large:'Broodguards',worm:'Worms',spitter:'Spitters',boss:'Behemoth'};
const values={small:8,medium:12,large:24,worm:20,spitter:18,boss:100};
export function wavePreview(level,index){
 const lanes=DIRECTIONS.map((direction,corner)=>({direction,corner,count:0,strength:0,types:{}}));
 for(const [i,type] of (level.waves[index]?.types||[]).entries()){const lane=lanes[i%4];lane.count++;lane.types[type]=(lane.types[type]||0)+1;lane.strength+=({small:1,medium:2,large:5,worm:4,spitter:3,boss:25})[type];}
 const max=Math.max(...lanes.map(l=>l.strength));
 return lanes.map(l=>({...l,primary:l.strength===max,description:Object.entries(l.types).map(([type,count])=>`${count} ${names[type]}`).join(' · ')}));
}

export function createFortifications({scene,world,enemies,state,status,damageEnemy,fx,sounds,toast}){
 const pads=[],root=new THREE.Group();root.name='BuildableDefenses';scene.add(root);
 const steel=new THREE.MeshStandardMaterial({color:0x687981,metalness:.65,roughness:.43}),dark=new THREE.MeshStandardMaterial({color:0x23313a,metalness:.6,roughness:.5}),orange=new THREE.MeshStandardMaterial({color:0xba5627,metalness:.5,roughness:.4}),cyan=new THREE.MeshBasicMaterial({color:0x74e6e5});
 const beamMaterial=new THREE.LineBasicMaterial({color:0x99f8ff,transparent:true,opacity:.9});
 const fireCanvas=document.createElement('canvas');fireCanvas.width=fireCanvas.height=64;const ctx=fireCanvas.getContext('2d'),g=ctx.createRadialGradient(32,32,2,32,32,31);g.addColorStop(0,'#fff0aa');g.addColorStop(.3,'#ffb329');g.addColorStop(.65,'#f8540966');g.addColorStop(1,'#da230000');ctx.fillStyle=g;ctx.fillRect(0,0,64,64);const fireMap=new THREE.CanvasTexture(fireCanvas);fireMap.colorSpace=THREE.SRGBColorSpace;
 function mesh(parent,geo,mat,x,y,z){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m;}
 function box(parent,w,h,d,x,y,z,mat=steel){return mesh(parent,new THREE.BoxGeometry(w,h,d),mat,x,y,z);}
 function barrel(parent,r,len,x,y,z,mat=dark){const m=mesh(parent,new THREE.CylinderGeometry(r,r,len,12),mat,x,y,z);m.rotation.x=Math.PI/2;return m;}
 for(let i=0;i<4;i++){
  const x=i%2?10:-10,z=i<2?-17:17,group=new THREE.Group();group.position.set(x,world.terrain.heightAt(x,z),z);root.add(group);
  box(group,1.5,.4,1.5,0,.2,0,dark);box(group,1,.85,1,0,.8,0,steel);
  const ring=mesh(group,new THREE.TorusGeometry(2.1,.045,6,48),cyan.clone(),0,.09,0);ring.rotation.x=-Math.PI/2;
  const label=document.createElement('canvas');label.width=256;label.height=128;const c=label.getContext('2d');c.fillStyle='#13232b';c.fillRect(0,0,256,128);c.fillStyle='#9af4e1';c.font='bold 50px monospace';c.textAlign='center';c.fillText(DIRECTIONS[i],128,59);c.font='20px monospace';c.fillText('BUILD PAD',128,100);const map=new THREE.CanvasTexture(label);map.colorSpace=THREE.SRGBColorSpace;
  const sign=mesh(group,new THREE.PlaneGeometry(1.4,.7),new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide}),0,1.25,.8);sign.rotation.y=i<2?0:Math.PI;
  const models={};
  for(const type of ['gun','flame','fence']){
   const model=new THREE.Group();model.visible=false;group.add(model);
   const pivot=new THREE.Group();pivot.position.y=1.8;model.add(pivot);
   if(type==='fence'){
    for(const side of [-1,1]){box(model,.22,2.6,.22,side*1.65,1.3,0,dark);for(let y=.5;y<2.5;y+=.4)mesh(model,new THREE.TorusGeometry(.18,.045,6,12),cyan,side*1.65,y,0).rotation.x=Math.PI/2;}
    for(const y of [.6,1.35,2.1])model.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-1.65,y,0),new THREE.Vector3(1.65,y,0)]),beamMaterial));
   }else{
    mesh(model,new THREE.CylinderGeometry(.35,.55,.65,12),steel,0,1.35,0);box(pivot,.95,.55,.9,0,0,0,type==='flame'?orange:steel);
    for(const side of [-1,1])barrel(pivot,type==='flame'?.15:.065,1.4,side*.25,0,-.95);
    if(type==='flame')for(const side of [-1,1])mesh(pivot,new THREE.CylinderGeometry(.2,.2,.8,12),orange,side*.55,-.1,.25);
    else for(let j=0;j<5;j++)box(pivot,.85,.07,.06,0,.3,-.35+j*.15,dark);
   }
   const muzzle=new THREE.Object3D();muzzle.position.z=-1.7;pivot.add(muzzle);models[type]={model,pivot,muzzle};
  }
  // Reuse preallocated effects so building and first attacks never compile shaders.
  const flame=new THREE.Group();group.add(flame);const sprites=[];
  for(let j=0;j<18;j++){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:fireMap,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,opacity:.3}));flame.add(s);sprites.push(s);}flame.visible=false;
  const arc=new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({length:9},()=>new THREE.Vector3())),beamMaterial);arc.visible=false;scene.add(arc);
  const pad={index:i,name:DIRECTIONS[i],group,models,ring,flame,sprites,arc,type:null,hp:0,maxHp:0,level:0,spent:0,cooldown:0,time:0,position:new THREE.Vector3(x,group.position.y+1.6,z)};pads.push(pad);
  // The fixed base is solid even before construction; builds never change the path grid.
  world.colony.obstacles.push({minX:x-.75,maxX:x+.75,minZ:z-.75,maxZ:z+.75,minY:group.position.y,maxY:group.position.y+1.25,kind:'defense',pad:i});
 }
 status.salvage=180;status.earned=0;status.selectedPad=0;status.buildOpen=false;
 const canBuild=()=>state.mode==='playing'&&status.phase==='prepare';
 function sync(p){for(const [type,m] of Object.entries(p.models))m.model.visible=p.type===type&&p.hp>0;p.ring.material.color.setHex(!p.type?0x74e6e5:p.hp<=0?0xff5544:p.type==='flame'?0xffa447:p.type==='fence'?0x95dfff:0xe9d694);}
 function spend(cost){if(status.salvage<cost){toast(`NEED ${cost-status.salvage} MORE SALVAGE`);return false;}status.salvage-=cost;return true;}
 function build(index,type){const p=pads[index],spec=DEFENSE_TYPES[type];if(!canBuild()||!p||!spec||p.type)return false;if(!spend(spec.cost))return false;Object.assign(p,{type,hp:spec.hp,maxHp:spec.hp,level:1,spent:spec.cost});sync(p);sounds.pickup();toast(`${p.name} · ${spec.name.toUpperCase()} BUILT`);return true;}
 function upgradeCost(p){return p.level===1?90:150;}
 function repairCost(p){return p.type?Math.ceil(DEFENSE_TYPES[p.type].cost*.4):0;}
 function upgrade(index){const p=pads[index];if(!canBuild()||!p?.type||p.hp<=0||p.level>=3)return false;const cost=upgradeCost(p);if(!spend(cost))return false;p.spent+=cost;p.level++;p.maxHp+=80;p.hp=p.maxHp;sync(p);sounds.pickup();toast(`${p.name} DEFENSE · LEVEL ${p.level}`);return true;}
 function repair(index){const p=pads[index];if(!canBuild()||!p?.type||p.hp===p.maxHp)return false;if(!spend(repairCost(p)))return false;p.hp=p.maxHp;sync(p);sounds.pickup();toast(`${p.name} DEFENSE RESTORED`);return true;}
 function sell(index){const p=pads[index];if(!canBuild()||!p?.type)return false;status.salvage+=Math.floor(p.spent*.5);Object.assign(p,{type:null,hp:0,maxHp:0,level:0,spent:0});sync(p);p.flame.visible=p.arc.visible=false;toast(`${p.name} PAD CLEARED · 50% SALVAGE RECOVERED`);return true;}
 function reward(e){if(e.salvageClaimed)return;e.salvageClaimed=true;const value=values[e.type]||8;status.salvage+=value;status.earned+=value;}
 function hurt(p,amount){if(state.mode!=='playing'||status.phase!=='assault'||!p?.type||p.hp<=0)return;p.hp=Math.max(0,p.hp-amount);if(p.hp>0&&p.hp<p.maxHp*.3)p.ring.material.color.setHex(0xff8855);if(!p.hp){sync(p);p.flame.visible=p.arc.visible=false;fx.burst(p.position,18,'spark');toast(`${p.name} DEFENSE DISABLED · REPAIR BETWEEN WAVES`);}}
 function nearestThreat(e){return pads.filter(p=>p.type&&p.hp>0&&p.position.distanceTo(e.aimPoint())<(e.type==='spitter'?32:11)&&world.clearLine(e.aimPoint(),p.position,0)).sort((a,b)=>a.position.distanceToSquared(e.root.position)-b.position.distanceToSquared(e.root.position))[0];}
 function slow(e){let factor=1;for(const p of pads)if(p.type==='fence'&&p.hp>0&&p.position.distanceTo(e.aimPoint())<DEFENSE_TYPES.fence.range+p.level-1&&world.clearLine(p.position,e.aimPoint(),0))factor=Math.min(factor,e.type==='boss'?.75:Math.max(.3,.6-p.level*.08));return factor;}
 function update(dt){for(const p of pads){p.time+=dt;p.cooldown-=dt;p.flame.visible=p.arc.visible=false;if(!p.type||p.hp<=0||status.phase!=='assault')continue;
  const spec=DEFENSE_TYPES[p.type],origin=p.position,range=spec.range+(p.level-1)*(p.type==='gun'?3:1);
  const targets=enemies.filter(e=>e.active&&e.hp>0&&e.aimPoint().distanceTo(origin)<range&&world.clearLine(origin,e.aimPoint(),0)).sort((a,b)=>a.root.position.distanceToSquared(world.colony.corePosition)-b.root.position.distanceToSquared(world.colony.corePosition));const enemy=targets[0];if(!enemy)continue;const aim=enemy.aimPoint();
  if(p.type==='fence'){p.arc.visible=true;const points=p.arc.geometry.attributes.position;for(let j=0;j<9;j++){const at=origin.clone().lerp(aim,j/8);if(j>0&&j<8)at.y+=Math.sin(p.time*30+j*7)*.2;points.setXYZ(j,at.x,at.y,at.z);}points.needsUpdate=true;p.arc.geometry.computeBoundingSphere();continue;}
  const model=p.models[p.type];model.pivot.rotation.y=Math.atan2(-(aim.x-origin.x),-(aim.z-origin.z));model.pivot.updateMatrixWorld(true);const muzzle=model.muzzle.getWorldPosition(new THREE.Vector3());
  if(p.type==='gun'){if(p.cooldown<=0){p.cooldown=.22;damageEnemy(enemy,12+(p.level-1)*5,aim);fx.trace(muzzle,aim);fx.burst(muzzle,2,'spark');}}
  else{p.flame.visible=true;const direction=aim.clone().sub(muzzle).normalize();for(let j=0;j<p.sprites.length;j++){const t=((p.time*2+j/p.sprites.length)%1),s=p.sprites[j];s.position.copy(muzzle).addScaledVector(direction,t*range).sub(p.group.position);s.position.x+=Math.sin(j*8+p.time*13)*t*.55;s.position.y+=t*t*.5;s.scale.setScalar(.25+t*2.1);s.material.opacity=(1-t)*.34;}
   for(const target of targets){const delta=target.aimPoint().sub(origin),along=delta.dot(direction);if(along>0&&delta.addScaledVector(direction,-along).length()<1+along*.25+target.hitRadius){damageEnemy(target,(65+(p.level-1)*25)*dt,target.aimPoint());target.burn=1;}}
  }
 }}
 return {pads,build,upgrade,repair,sell,reward,hurt,nearestThreat,slow,update,upgradeCost,repairCost};
}
