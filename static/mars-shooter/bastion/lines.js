import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export const fronts=[-96,-58,-20];
const V=T.Vector3,clamp=T.MathUtils.clamp;
const signs=['01   /   RANGE','02   /   FOUNDRY','04   /   BASTION'];

// Two field works on one continuous route. Each moving part is batched
// separately so its rigid body and the walkable surface can change together.
export function buildLines(g,team,status,combat,comms,texture){
  const {scene,world,fx,sounds,player,state,keys,toast}=g;
  const fort=world.colony,d=fort.deck,f=fort.floor;
  const metal=(color,map=null)=>new T.MeshStandardMaterial({color,map,metalness:.34,roughness:.62});
  const steel=metal(0x27363d),rim=metal(0x987261),rust=metal(0x963722),ivory=metal(0xe3ddd2,texture),iron=metal(0x81949f,texture);
  const light=color=>new T.MeshBasicMaterial({color,toneMapped:false});
  const white=light(0xe6ffff),amber=light(0xff802a),red=light(0xff3215),blue=light(0x5dffff);
  const group=(x,y,z,parent=scene)=>{
    const root=new T.Group();parent.add(root);root.position.set(x,y,z);return root;
  };
  function fit(parent,draw){
    const bins=new Map();
    draw((m,x,y,z,w,h,l,roll=0,pitch=0)=>{
      if(!bins.has(m))bins.set(m,[]);
      const geo=new T.BoxGeometry(w,h,l);
      if(m.map){
        const uv=geo.attributes.uv;
        for(let i=0;i<uv.count;i++){
          const face=Math.floor(i/8);
          uv.setXY(i,uv.getX(i)*(face?w:l)/3,uv.getY(i)*(face===1?l:h)/3);
        }
      }
      bins.get(m).push(geo.rotateZ(roll).rotateX(pitch).translate(x,y,z));
    });
    for(const [mat,parts] of bins){
      const mesh=new T.Mesh(mergeGeometries(parts),mat);
      mesh.castShadow=mesh.receiveShadow=!mat.isMeshBasicMaterial;parent.add(mesh);
      parts.forEach(p=>p.dispose());
    }
    return parent;
  }
  function stencil(parent,label,x,y,z,width,turn=0){
    const c=document.createElement('canvas');c.width=768;c.height=128;
    const ctx=c.getContext('2d');ctx.fillStyle='#172127';ctx.fillRect(0,0,768,128);
    ctx.fillStyle='#f4a444';ctx.fillRect(0,0,14,128);ctx.fillRect(754,0,14,128);
    ctx.fillStyle='#f3eddb';ctx.font='900 81px monospace';ctx.textAlign='center';ctx.fillText(label,384,92,705);
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    const plate=new T.Mesh(new T.PlaneGeometry(width,width/6),new T.MeshBasicMaterial({map}));
    parent.add(plate);plate.position.set(x,y,z);plate.rotation.y=turn;
  }
  const firstNode=scene.children.length;
  const fires=[];
  function fire(parent,x,y,z,size){
    const node=group(x,y,z,parent);
    if(size>2){
      const core=fort.spread[0].clone();
      core.visible=true;core.scale.setScalar(size*.3);
      core.position.set(0,-1,0);node.add(core);
    }
    const plumes=[];
    for(let i=0;i<11;i++){
      const hot=i<5;
      const sprite=new T.Sprite(new T.SpriteMaterial({map:world.glow,color:hot?i%2?0xff4b0a:0xffae32:0x201818,
        blending:hot?T.AdditiveBlending:T.NormalBlending,depthWrite:false,transparent:true}));
      node.add(sprite);plumes.push(sprite);
    }
    fires.push(t=>{
      if(!node.visible)return;
      plumes.forEach((a,i)=>{
        const hot=i<5,u=(i*.31+t*(hot?.89:.16))%1;
        const k=size*(hot?1.2-u*.8:1+u*3.7);
        a.position.set(Math.sin(i*41+u*3)*size*.36+u*u*size*(hot?.6:3),size*u*(hot?1.32:6),.34*Math.sin(4*i));
        a.scale.set(k,k*(hot?2.4:1.34),1);a.material.opacity=(1-u)*(hot?1:.83);
      });
    });
    node.visible=false;return node;
  }
  function tower(parent,x){
    const root=fit(group(x,0,0,parent),box=>{
      for(const a of [-1,1])for(const b of [-1,1]){
        box(steel,a*1.1,3,b*1.15,.26,6,.26);
        box(rust,a*1.1,.69,b*1.15,.4,1.38,.4);
        box(rim,0,3,b*1.15,.16,6.4,.16,a*.37);
      }
      for(const y of [5.5,7.6])box(steel,0,y,0,4.4,.36,4.1);
      box(iron,0,6.25,0,3.87,1.24,3.8);box(white,0,7,0,3.67,.36,3.67);
      for(let i=-2;i<=2;i++)box(steel,i*.81,7,0,.11,.86,3.75);
      box(steel,.84,9,0,.09,3.5,.09);box(red,.84,10.8,0,.16,.27,.16);
      for(const a of [-1,1]){
        box(steel,0,5,a*1.84,3.4,.86,.51,0,.33*a);
        for(let i=-2;i<=2;i++)box(white,i*.63,4.96,a*2.12,.47,.48,.055,0,.33*a);
      }
    });
    return root;
  }
  const works=fronts.slice(0,2).map((z,i)=>{
    const wall=group(0,d,z),panels=[];
    for(let j=-5;j<=5;j++){
      const panel=group(j*4,0,0,wall);panels.push(panel);
      fit(panel,box=>{
        box(i?iron:ivory,0,-2.86,0,3.97,5.65,4.8);
        box(iron,0,-.08,0,3.95,.16,4.86);
        for(const a of [-1,1]){
          box(steel,1.79,-2.55,a*2.48,.34,5.74,.32);
          box(i?rust:rim,0,-.44,a*2.49,3.94,.63,.18);
          box(amber,0,-.44,a*2.59,2.8,.068,.04);
          if(i){
            box(steel,0,-2.85,a*2.51,5.1,.34,.28,.81*Math.sign(j));
            box(rim,-1.46,-2.55,a*2.49,.22,5.2,.31);
          }
          box(rim,0,.015,a*1.95,3.97,.035,.1);
        }
        if(j){
          box(steel,0,.17,-2.24,3.78,.34,.35);
          box(ivory,0,.36,-2.24,3.8,.1,.4);
          box(blue,0,.22,-2.053,1.56,.054,.02);
        }
        for(let k=0;k<8;k++)box(steel,-1.8+k*.48,.01,1.66,.24,.026,.29);
      });
    }
    const towers=[tower(wall,-19),tower(wall,19)];
    for(const a of [-1,1])stencil(wall,signs[i],a*10,-1.92,-2.72,7.2,Math.PI);
    const gate=fit(group(0,-.71,-2.65,wall),box=>{
      box(steel,0,-2.3,0,6.58,5.94,.45);
      for(let j=-4;j<=4;j++)box(rust,j*.69,-2.3,-.25,.59,5.4,.21);
      for(const y of [-3.84,-1.29,.36])box(rim,0,y,-.41,6.9,.28,.36);
      for(let j=-5;j<=5;j++)box(amber,j*.5,.46,.24,.17,.26,.035,.48);
    });
    const scars=fit(group(0,0,0,wall),box=>{
      for(const a of [-1,1])for(let k=0;k<9;k++)box(steel,a*(.44+.16*k),.035,-2+k*.47,.075,.04,.68,k%2?.82:-.28);
    });
    scars.visible=false;
    const burns=[fire(scene,-18,f+2,z,3.7),fire(scene,3,f+1.85,z,2.4),fire(scene,15,f+2.2,z,3.3)];
    const arch=fit(group(0,0,-3.4,wall),box=>{
      for(const a of [-1,1]){
        box(steel,a*4.44,-.84,0,.6,9.5,.78);
        box(rust,a*4.44,1,0,.68,1.87,.88);
        box(blue,a*4.44,2.49,-.42,.31,.85,.08);
      }
      box(steel,0,4,0,9.64,1.5,.82);
    });
    stencil(arch,signs[i],0,4,-.44,8.4,Math.PI);
    if(!i)arch.visible=false;
    return {wall,towers,panels,gate,scars,burns,arch};
  });
  // The causeway stays behind as rubble. The second span folds in sections.
  const spans=[],road=[];
  for(let i=0;i<2;i++){
    const z=fronts[i]+2.42;
    for(let j=0;j<11;j++){
      const section=group(0,d,z+j*3);
      fit(section,box=>{
        box(i?iron:ivory,0,-.36,1.5,8,.72,2.995);
        box(steel,0,-.8,1.5,7.8,.22,2.84);
        for(const a of [-1,1]){
          box(steel,a*3.87,.22,1.5,.28,.44,3);
          box(amber,a*3.87,.45,1.5,.12,.044,1.91);
          box(rim,a*3.43,.016,1.5,.16,.03,3);
          box(blue,a*.36,.027,1.5,.96,.03,.145);
          if(!i)box(iron,a*3,-3,1.5,1.23,5.5,2.9);
          if(i)box(steel,a*3.76,-1.14,1.5,.24,.21,3.32,0,.45*a);
        }
      });
      (i?spans:road).push(section);
    }
  }
  fit(group(0,f,fronts[0]-14),box=>{
    for(const a of [-1,1])for(let j=0;j<5;j++)for(const b of [-1,1]){
      const x=a*(7+j*4);
      box(iron,x,.11,b*1.55,3.91,1.02,.64);
      box(steel,x,.65,b*1.55,3.97,.11,.79);
      box(rust,x+a*1.6,.33,b*1.55,.26,.98,.84);
    }
  });
  const release=fit(group(2,d,-21.3),box=>{
    box(steel,0,.65,0,.53,1.3,.57);
    box(rust,0,1.12,0,.89,.38,.69);
    box(blue,0,1.38,0,.76,.17,.52);
  });
  stencil(release,'H   /   DROP',0,1.93,-.29,2.64,Math.PI);
  const reactor=fit(group(0,d,0),box=>{
    box(steel,0,.78,0,2,1.56,1.2);
    for(let j=-3;j<=3;j++)box(blue,j*.21,.88,0,.097,.59,1.27);
    for(const a of [-1,1])box(rust,a*.91,.87,0,.31,1.74,1.43);
  });
  stencil(reactor,'GRID  /  H',0,1.41,.64,1.8);
  const fault=fire(reactor,0,1,0,1.27);
  const barricade=fit(group(0,f,0),box=>{
    for(let j=-1;j<=1;j++){
      box(iron,j*2,.76,0,1.96,1.72,.7);
      box(steel,j*2,1.53,0,1.99,.37,.76);
      for(let k=-1;k<=1;k++)box(amber,j*2+k*.5,1.52,0,.22,.29,.81,-.49);
    }
  });
  const ruins=scene.children.slice(firstNode);
  for(const n of ruins)n.userData.outwork=true;
  fort.outworks=age=>{
    const radius=age*12.5+Math.max(0,age-2.4)*7;
    for(const n of ruins)if(Math.abs(n.position.z)<radius)n.visible=false;
  };
  const originals=team.map(s=>({home:s.home.clone(),yaw:s.homeYaw,wall:s.wall,base:s.base?.position.clone()}));
  const surface=fort.surface,walkable=fort.walkable,solid=fort.solidAt;
  const outside=(x,z)=>status.phase!=='retreat'&&status.front&&Math.abs(x)<=21.6&&Math.abs(z-status.front)<=2.4;
  const route=(x,z)=>status.front&&Math.abs(x)<3.86&&z>status.front&&z<=(status.phase==='retreat'?status.front+39:status.front+9);
  fort.surface=(x,z)=>outside(x,z)||route(x,z)?d:surface(x,z);
  fort.walkable=(x,z,r)=>status.front?outside(x,z)||route(x,z):
    walkable(x,z,r)&&!(status.phase==='assault'&&status.wave===5&&surface(x,z)>f+.65);
  fort.solidAt=(p,r)=>status.front&&p.z<-23?p.y<=fort.surface(p.x,p.z)+r:solid(p,r);
  function place(i){
    const z=status.front=i<2?fronts[i]:0;
    const positions=[-7,7,14,-14,-4,10,3,-11,17,-16];
    for(const s of team){
      const j=s.index,old=originals[j];
      s.home.copy(old.home);s.homeYaw=old.yaw;s.wall=old.wall;
      if(z){s.home.set(positions[j],d,z+(j<4?.95:0));s.homeYaw=Math.PI;s.wall=0;}
      if(s.base){
        s.rifle??=s.mixer.getRoot().getObjectByName('equip_energy_rifle');
        s.base.rotation.z=0;s.base.position.copy(old.base);
        if(z)s.base.position.set(positions[j],d,z-.45);
        s.base.visible=s.pivot.visible=!z||i===1&&j<2;
        s.pivot.position.copy(s.base.position);s.pivot.position.y+=1.48;
        s.pivot.rotation.set(0,z?0:-j*Math.PI/2,0,'YXZ');
        s.disabled=!s.pivot.visible;
      }
      if(i<3){s.soldier.position.copy(s.home);s.soldier.rotation.y=s.homeYaw;}
    }
    for(const [j,p] of road.entries()){
      p.position.y=i?f-.34+.15*Math.sin(j*3):d;
      p.rotation.z=i?.13*Math.sin(j*9):0;
    }
    release.visible=false;
    reactor.position.set(z?11:14,z?d:f,z?z+1.6:9);
    reactor.rotation.y=z?Math.PI:0;reactor.visible=i>=1&&i<5;
    barricade.position.set(i===2?23:i===3?8:-8,f,i===2?-8:i===3?23:-23);
    barricade.rotation.y=i===2?Math.PI/2:0;barricade.visible=i>=2&&i<5;
    for(let k=0;k<2;k++)collapse(k,k<i?1:0);
    drop(i>=2?1:0);
  }
  function collapse(i,u){
    const {panels,towers,gate,burns,arch,scars}=works[i];
    panels.forEach((p,j)=>{
      const a=clamp(u*1.6-Math.abs(j-(i?5:1))*.058,0,1);
      p.position.y=-a*a*(4.3+.49*Math.sin(j*5));p.rotation.x=a*.57*Math.cos(j*17);p.rotation.z=.22*a*Math.sin(j*7);
    });
    towers.forEach((p,j)=>{p.rotation.z=(j?-1:1)*Math.max(u*u*(1.42+j*.25),j===0&&status.tower===0&&i+1===status.wave?1.46:0);});
    gate.rotation.x=Math.max(u,status.gate===0&&i+1===status.wave?.88:0)*1.46;
    arch.rotation.z=u*.57;arch.position.y=-u*7;
    scars.visible=u>.04||status.gate<65&&i+1===status.wave;
    burns.forEach((p,j)=>p.visible=u>.17+j*.18);
  }
  function drop(u){
    spans.forEach((p,i)=>{
      const k=clamp(u*1.75-i*.072,0,1);
      p.rotation.x=k*(.92+i%3*.32);p.position.y=d-4.9*k*k;
    });
  }
  let repair=0,gun=null;
  function start(i,choice){
    Object.assign(status,{tower:100,gate:choice===2?165:85,grid:choice===4?160:80,
      gun:choice===1?150:65,choice,order:'',commandAt:0,suppress:0,locked:false});
    if(i===2&&status.saved.substation){status.grid=160;status.gun=150;}
    repair=0;place(i);
    gun=fort.turrets[i===2?1:i===3?2:0];
    if(i===4){status.grid=choice===4?135:0;status.gun=choice===1||choice===4?100:0;}
    sync();
  }
  function sync(){
    const retreat=status.phase==='retreat',i=status.wave-1;
    const off=status.grid<=0||status.locked;
    fort.outage=off;
    fault.visible=off;
    if(i<2&&!retreat){
      collapse(i,0);
      works[i].burns[0].visible=!status.tower;
      works[i].burns[1].visible=!status.gate;
    }
    barricade.rotation.x=status.gate?0:1.49;
    for(const s of fort.turrets){
      const battery=status.wave===5&&status.choice===1&&s===gun;
      s.remote=status.wave===5&&status.phase==='assault'&&(battery||status.choice===4&&!s.flame);
      s.disabled=retreat||!s.pivot.visible||off&&!battery||s===gun&&!status.gun;
      s.rifle.visible=s.disabled&&s.pose==='aim';
      if(s.disabled&&combat.mounted===s){combat.toggle();toast('STATION LOST · ON FOOT');}
    }
    white.color.setHex(off?0x301910:0xeaffff);
    blue.color.setHex(off?0xff4022:0x5dffff);
  }
  const point=key=>key==='grid'?reactor.position:key==='gun'?gun.pivot.position:
    key==='tower'?works[0].towers[0].getWorldPosition(new V()):
      status.front?new V(0,f,status.front-2.8):barricade.position;
  function hit(key,n){
    if(!status[key])return;
    const p=point(key).clone();p.y+=.7;
    status[key]=Math.max(0,status[key]-n);
    fx.burst(p,24,'spark');sounds.impact();
    if(!status[key]){
      sounds.explosion();state.blastShake=.65;
      if(status.locked&&key==='grid'){toast('GENERATOR LOST · STATIONS OFFLINE');return;}
      if(key==='grid'&&status.wave<5)comms.say('grid',3);
      if(status.wave===5&&key!=='gate'){toast('STATION LOST');return;}
      toast(({gate:'DEFENSE BREACHED',tower:'WATCHTOWER DOWN',grid:'GRID OFFLINE · H AT GENERATOR',gun:'TURRET JAMMED · H TO REPAIR'})[key]);
    }
    sync();
  }
  function tick(t){for(const fn of fires)fn(t);}
  function update(){
    if(status.wave===4&&status.age>=85&&!status.locked){
      status.locked=true;hit('grid',200);
    }
    sync();
  }
  function fix(){
    if(status.locked||status.phase!=='assault'||combat.mounted||status.wave<2||status.wave===5)return '';
    for(const key of ['grid','gun'])if(status[key]<60&&point(key).distanceTo(player)<3.4)return key;
    return '';
  }
  function interact(dt){
    const key=fix();
    if(!key||!keys.has('KeyH')){repair=0;return false;}
    repair+=dt;
    if(repair>=2){status[key]=90;repair=0;sounds.pickup();sync();toast(key.toUpperCase()+' RESTORED');}
    return true;
  }
  return {start,place,collapse,drop,release,hit,point,update,tick,interact,works,
    hint:()=>fix()?'HOLD H · REPAIR '+fix().toUpperCase()+' '+Math.floor(repair*50)+'%':''};
}
