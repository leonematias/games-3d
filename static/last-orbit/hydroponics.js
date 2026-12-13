import * as T from 'three';
import {TgcLoader} from '../meshviewer/tgc-loader.js';
import {V} from './hold.js';
import {consoleUnit,deck,mesh,point,sides} from './decks.js';

const intake={
  from:'05  /  Lifeboat 2  ·  delayed transmission',heading:'Thirty-one children',
  body:'“Kestrel? It’s Hale. I counted thirty-one children into this boat. The monitor says thirty-two heartbeats. I’ve counted them three times.”\n\nBehind him, a pump kicks on. The extra beat grows louder.',
  action:'Trace the water line',tip:'Hold G to face a red filter. Walk close and hold H to drain it quietly. Shooting the membrane is faster, but the Reaver hears every shot.'
};
const report={
  from:'05  /  Water lab  ·  Dr. Imani Sen',heading:'The first glass',
  body:'“Every miner drank from the first melt. I kept a sample in the dark. It grew a fine red thread between the ice crystals. When the pipe ran dry, the thread broke.”\n\nThe boat took water from this line. Hale has to empty the tank before the children drink.',
  action:'Copy the purge sequence',tip:'The ship’s distress loop is drowning out the return channel. Take the aft lift to the Signal Array to reach Hale.'
};

async function plantBeds(scene,name,sites){
  const dir='Meshes/Plants/'+name;
  const response=await fetch('/games-3d/meshes/files/'+dir+'/'+name+'-TgcScene.xml');
  if(!response.ok)throw Error('Missing plant '+name);
  const loader=new TgcLoader({fileRoot:'/games-3d/meshes/files/',anisotropy:4});
  const {object}=await loader.load(await response.text(),{xmlDir:dir});
  object.updateMatrixWorld();
  const bounds=new T.Box3().setFromObject(object),base=bounds.min.y,height=bounds.max.y-base;
  object.traverse(src=>{
    if(!src.isMesh)return;
    const plants=new T.InstancedMesh(src.geometry,src.material,sites.length);
    for(const material of [src.material].flat()){
      material.side=T.DoubleSide;material.alphaTest=.45;material.transparent=false;material.depthWrite=true;
    }
    sites.forEach(([x,y,z,h],i)=>{
      const k=h/height;
      const m=new T.Matrix4().makeRotationY(i*2.4).scale(V(k,k,k)).setPosition(x,y-k*base,z);
      plants.setMatrixAt(i,m.multiply(src.matrixWorld));
    });
    plants.name=name;scene.add(plants);
  });
}

function greenhouse(kit,accent){
  const {box,solid,scene,steel,dark,pale,ice,black,gold,label,glow,bright}=kit;
  const leaf=new T.MeshStandardMaterial({color:0x53ab59,side:T.DoubleSide}),sun=bright(0xffdc97);
  const a=[],b=[];
  for(const s of sides){
    for(let i=0;i<8;i++){
      const z=-6-i*6;
      for(const y of [0,5.4]){
        solid(s*7.88,y+.57,z,6.22,1.14,5.65,dark);
        box(s*7.88,y+1.14,z,6.33,.13,5.8,steel);
        box(s*7.88,y+1.23,z,6,.1,5.5,black);
        box(s*4.72,y+.9,z,.09,.088,5.48,accent);
        box(s*4.73,y+.29,z,.15,.26,5.45,steel);
        for(let j=0;j<5;j++){
          box(s*4.67,y+.58,z-2+j*.18,.06,.18,.073,j===2?gold:black);
          a.push([s*(5.6+.3*Math.cos(i+j)),y+1.18,z-2.3+j*1.15,1.05+.56*Math.sin(i+j)**2]);
          b.push([s*7.8,y+1.2,z-2.4+j*1.25,2.2+1.24*Math.cos(j*2+i)**2]);
        }
        for(const x of [5.6,8]){
          box(s*x,y+4.9,z,.56,.25,5.55,dark);box(s*x,y+4.74,z,.4,.08,5.44,sun);
        }
        glow(s*5.45,y+4.52,z,2.45,1.16,true);
      }
      if(i%2===0)point(scene,s<0?0xabff99:0xffcd83,68,10,s*5.2,4.3,z);
      for(const x of [4.95,10.6]){
        solid(s*x,6.5,z+2.95,.29,13,.3,steel);
        box(s*(x-.13),3,z+2.95,.09,2.7,.33,ice);
      }
      for(let j=0;j<5;j++){
        const x=s*(9.9-1.97*j),y=12.93-.032*x*x;
        box(x,y,z+2.9,2.17,.42,.56,steel,-.064*x);
        box(x,y-.23,z+2.9,1.86,.07,.37,j===3?ice:dark,-.064*x);
        box(x,y+.03,z,.13,.24,6.1,dark);
      }
      for(let j=0;j<4;j++)box(s*(3.5+j*.24),11.9,z,.17,.21,6,j===1?gold:steel);
      // Long strands of fresh roots droop from the upper irrigation gutters.
      for(let j=0;j<10;j++){
        const x=s*(4.78+.22*Math.cos(i+j)),dz=z-2.6+j*.54;
        const len=1.3+2.4*Math.sin(i*9+j*3.7)**2;
        box(x,5.45-len*.5,dz,.032,len,.034,steel);
        for(let k=0;k<7;k++)box(x,5.41-len*(k+1)/7,dz+(k%2?.07:-.07),.035,.24,.113,leaf,Math.sin(j+k)*.65,k%2?-.79:.79);
      }
    }
    box(s*2.56,12.46,-27,.16,.16,50,pale);
    label('05',s*3.62,5.33,-52.59,2.1,.97);
  }
  const ready=Promise.all([plantBeds(scene,'Planta2',a),plantBeds(scene,'Planta',b)]);
  ready.catch(e=>console.warn('Greenhouse crops',e));
  const motes=[];
  for(let i=0;i<1450;i++)motes.push(Math.random()*19-9.5,Math.random()*11,-Math.random()*47-4);
  const geo=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(motes,3));
  const dust=new T.Points(geo,new T.PointsMaterial({color:0xfffba9,size:.032,transparent:true,opacity:.66}));
  scene.add(dust);return {ready,dust};
}

function filter(kit,s,z,index){
  const {scene,box,solid,steel,dark,black,label,gold,bright}=kit;
  const x=s*4.28;
  solid(x,1,z,1.46,2,2.2,dark);
  const p=V(x,2.87,z);
  const shell=solid(...p,1.46,1.74,1.5,null,'membrane');
  const tube=new T.MeshStandardMaterial({color:0x8b122c,metalness:.22,roughness:.55,emissive:0xb60715});
  const tissue=new T.MeshStandardMaterial({color:0x6f1322,emissive:0x4c0608,roughness:.3});
  const core=mesh(scene,new T.SphereGeometry(.76,24,16),tube,...p);
  const bulb=bright(0xff6449),halo=point(scene,0xff3216,50,6,x-s,2.8,z);
  for(const y of [1.95,3.83]){
    box(x,y,z,1.74,.17,1.98,steel);box(x,y+.11,z,1.73,.065,1.96,bulb);
  }
  for(const side of sides){
    box(x,2.86,z+side*.91,.21,1.88,.18,gold);
    box(x,4.45,z+side*.49,.35,1.14,.32,steel);
  }
  box(x-s*.75,1.4,z,.06,.62,1.61,black);
  label('P 0'+index,x-s*.8,1.41,z,1.38,.5,-s*Math.PI/2,'#c8ffed');
  label('P 0'+index,x,1.32,z+1.11,1.16,.5);
  const veins=[];
  for(let i=0;i<7;i++){
    const path=[];
    for(let j=0;j<=14;j++){
      const a=i*.9+j*.12;
      const r=.28+.49*Math.sin(Math.PI*j/14);
      path.push(V(x+Math.sin(a)*r,2.03+j*.12,z+Math.cos(a)*r));
    }
    veins.push(mesh(scene,new T.TubeGeometry(new T.CatmullRomCurve3(path),20,i%2?.038:.067,6),i%2?bulb:tissue,0,0,0));
  }
  function animate(time,done,drain){
    const pulse=Math.sin(time*4)**16;
    bulb.color.setHex(done?0x69ffbc:0xff6339);
    halo.color.setHex(done?0x55ffa7:0xff250c);
    halo.intensity=done?16:34+pulse*68;
    shell.disabled=done;core.visible=!done;
    for(const vein of veins)vein.visible=!done;
    core.scale.setScalar((1-drain*.8)*(.88+pulse*.13));core.scale.y*=1.16;
    tube.emissiveIntensity=.72+pulse*2;
  }
  return {p,shell,animate};
}

export function buildGarden(scene){
  const {kit,level,gates,accent}=deck(scene,'05',[[2.5,0,-12],[-2.74,0,-25],[2.72,0,-38],[-2.66,0,-47]]);
  const {ready,dust}=greenhouse(kit,accent);
  const start=consoleUnit(kit,1.55,-7,'INCOMING'),lab=consoleUnit(kit,1.6,-48,'WATER LAB');
  const lines=[filter(kit,-1,-17,1),filter(kit,1,-29,2),filter(kit,-1,-41,3)];
  const exit=V(0,1.6,-57);
  kit.finish();
  let drain=0,hits=0;
  const chapter={
    name:'Hydroponics',zone:'05  /  HYDROPONICS',win:'Water isolated',next:'Signal Array',
    detail:'You have the purge sequence. The antenna lift climbs through the hull. Above you, Hale is still counting.',
    manual:'H reads a terminal. Hold G to face each red filter. Stand close and hold H to drain it quietly, or fire at the membrane within 13 m. Shots wake the Reaver. Reach the lab and take the lift.',
    intro:'Lifeboat 2 calling  /  G to face the receiver',
    guide(stage,p){
      if(stage===0)return {target:start.p,label:'Call',objective:'Answer Lifeboat 2',entry:intake};
      if(stage===4)return {target:lab.p,label:'Lab',objective:'Recover the purge sequence',entry:report};
      if(stage===5)return {target:exit,label:'Lift',objective:'Take the antenna lift'};
      const {p:target}=lines[stage-1],distance=p.distanceTo(target);
      const tip=distance<3.25?'Hold H  /  Drain quietly  '+Math.floor(drain*100)+'%':
        distance<13?'Approach to drain  ·  Space to rupture':'Move closer to the red filter';
      return {target,label:'P0'+stage,objective:'Isolate filter '+stage+' of 3',tip};
    },
    hit(stage,block){
      if(lines[stage-1]?.shell!==block.b||block.d>13)return false;
      return ++hits>=6;
    },
    reset(){drain=hits=0;},
    update(dt,time,stage,player,enemy,keys){
      gates(dt,stage===5,player.p,enemy);
      dust.position.y=.42*Math.sin(time*.34);
      start.light.color.setHex(stage?0x5afed0:0xffb656);
      lab.light.color.setHex(stage===5?0x5afed0:0xffb656);
      const current=lines[stage-1];
      if(current){
        const near=current.p.distanceTo(player.p)<3.25;
        drain=near&&keys.has('KeyH')?Math.min(1,drain+dt/1.6):0;
      }
      lines.forEach((line,i)=>line.animate(time,stage>i+1,stage===i+1?Math.max(drain,hits/6):0));
      if(drain===1)return 'advance';
      if(stage===5&&player.p.z< -55)return 'win';
    },
    message(stage){return ['','Trace the pulse  /  G to locate','Feed 01 isolated','Feed 02 isolated','Lines dry  /  Check the lab','Lift unlocked'][stage];}
  };
  return {...level,chapter,ready};
}
