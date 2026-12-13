import {ammoCases} from './supplies.js';
import {ducts,emergencyCover} from './survival.js';
import * as T from 'three';
import {V,hullKit,texture} from './hold.js';
import {shipGate} from './interior.js';
import {deckReflection} from './surfaces.js';

const {PI,sin,cos}=Math;
const sides=[-1,1];
const painted=(map,color)=>new T.MeshStandardMaterial({map,color,roughness:.38,metalness:.24});
const desk=V(0,1.42,-16),windowPane=V(0,8.5,-32),archive=V(0,8.5,-43);
const throughGlass=V(0,8.5,-33.4);
const throughHatch=V(6.5,1.84,-33.4);
const lift=V(0,1.6,4);
export const records=[
  {from:'Intake   /   Dr. Imani Sen',heading:'Six empty beds',
   body:'All six miners came back from the ice dig with a second pulse. Same rhythm, down to the millisecond. At 03:12 their hearts stopped. The other pulse kept going. Now I can feel it through the floor.',
   action:'Cut gravity to reach the archive',
   tip:'Gunfire and magnetic footsteps carry through steel. Hold B to face each quiet foothold. Tap F on the boot outline to reach the vent without taking a step.'},
  {from:'Quarantine   /   Final entry',heading:'Who opened the dock?',
   body:'I let you in. Hale got the last children into Lifeboat 2 before we lost the deck. The thing in the ducts followed their footsteps. If you get the boat loose, send this warning with it. There’s another pulse aboard.',
   action:'Take recorder and return to the lift',
   tip:'The lower gate unlocks. Gravity returns after ten seconds unless the Reaver is hunting. Use G and F to cross the deck silently. Walk to the lift once gravity returns.'}
];

export function buildMedical(scene){
  const kit=hullKit(scene,'04');
  const {box,solid,shade,label,glow,cube,bright,maps,dark,steel,pale,ice,black,amber,gold}=kit;
  scene.background=new T.Color(0x040a10);scene.fog=new T.FogExp2(0x153640,.024);
  const reflect=deckReflection(scene,texture);
  const ambient=new T.HemisphereLight(0xcafaff,0x697e9b,1.12);
  const light=(color,power,range,x,y,z)=>{
    const l=new T.PointLight(color,power,range,1.65);l.position.set(x,y,z);scene.add(l);return l;
  };
  scene.add(ambient);
  const operating=light(0x88f8ff,145,19,0,7,-16);
  const alert=light(0xff381f,0,20,-3,6,-26);
  const guide=light(0xffa135,18,9,0,2,-14);
  light(0x51cfff,120,18,0,10,-39);
  const white=painted(maps.side,0xf2ffff),deck=painted(maps.deck,0xc1dfef);
  const teal=bright(0x46ffe3),red=bright(0xff5433),strips=bright(0xc4faff);
  const enamel=new T.MeshStandardMaterial({color:0xe1efed,roughness:.3});
  const glass=new T.MeshPhysicalMaterial({color:0x5fcdda,transparent:true,opacity:.28,roughness:.15,depthWrite:false});
  const tissue=new T.MeshStandardMaterial({color:0x671b2a,roughness:.23,metalness:.35});
  const mesh=(geometry,m,x,y,z)=>{
    const o=new T.Mesh(geometry,m);o.position.set(x,y,z);scene.add(o);return o;
  };
  const panel=(text,x,y,z,w,h,color='#bafef7',yaw=0)=>label(text,x,y,z,w,h,yaw,color);
  // The lift opens onto two banks of specimen columns. Keep the middle aisle clear.
  solid(0,-.5,-23,22,1,58,null);solid(0,13.5,-23,22,1,58,null);
  for(const z of [6.5,-52.5])solid(0,6.5,z,22,13,1,white);
  for(const s of sides){
    solid(s*11.5,6.5,-23,1,13,58,null);
    solid(s*6.75,6.5,-2,8.5,13,.72,white);
    solid(s*4,2,2,1,4,8,dark);
  }
  solid(0,8.5,-2,5,9,.72,steel);
  solid(0,4.5,2,8,1,8,dark);
  const liftDoor=shipGate(kit,-2,2.5);
  panel('LIFT   /   05',0,4.8,-2.4,4,1,'#ffcc75',PI);
  panel('HYDROPONICS',0,2,5.94,4,.7,'#ffcd7e',PI);
  for(let j=0;j<15;j++){
    const z=4-j*4;
    for(const s of sides){
      for(const x of [2,6,9.5]){
        box(s*x,-.1,z,x>9?3:4,.2,4,deck);box(s*x,13.1,z,x>9?3:4,.2,4,dark);
      }
      box(s*11.1,6.5,z,.2,13,4,white);
      box(s*10.91,6,z,.14,12,.16,dark);
      box(s*10.86,3,z,.14,.5,4,dark);
      box(s*10.81,3,z,.08,.1,3.7,strips);
      box(s*2.07,.012,z,.095,.018,3.98,teal);
      for(let i=0;i<5;i++)box(s*2.29,.012,z-1.6+i*.8,.24,.018,.09,pale);
      box(s*6.4,12.94,z,.78,.1,4,steel);box(s*6.4,12.87,z,.44,.05,3.7,strips);
      if(j<2){
        box(s*2,3.94,z,.26,.05,3.9,ice);
        box(s*3.45,1,z,.1,.05,4,teal);
      }
    }
  }
  for(const s of sides){
    for(const z of [-4,-11,-19,-27,-38,-47]){
      solid(s*10.6,6.5,z,.8,13,.65,dark);
      box(s*10.17,6.5,z,.1,10,.3,strips);
      solid(s*8.5,12.62,z,3.6,.76,.72,steel);
      for(let i=0;i<3;i++)solid(s*(9.85-i*.87),10.25+i*.83,z,.91,.94,.72,dark,'trim');
      glow(s*9.9,7,z,3,7);
    }
    panel('04',s*7.1,7.4,-2.4,9,4,'#7fbbc3',PI);
    panel('RESEARCH',s*7.1,4.7,-2.4,5,.86,'#bef8f3',PI);
    for(const y of [1,5,9])for(let k=0;k<4;k++)box(s*10.86,y+k*.18,-26,.23,.12,49,k===0?steel:dark);
  }

  // Each vat is a pressure cabinet with a clear front and a specimen suspended inside.
  const sphere=new T.SphereGeometry(1,18,12),drum=new T.CylinderGeometry(1.34,1.34,1,28);
  const brine=new T.MeshBasicMaterial({color:0x30eeeb,transparent:true,opacity:.18,depthWrite:false});
  const monitor=texture(512,256,c=>{
    c.fillStyle='#06141b';c.fillRect(0,0,512,256);
    c.strokeStyle='#163644';c.lineWidth=2;
    for(let i=0;i<512;i+=24){c.beginPath();c.moveTo(i,0);c.lineTo(i,256);c.moveTo(0,i);c.lineTo(512,i);c.stroke();}
    c.font='bold 26px monospace';c.fillStyle='#c2ffef';c.fillText('HR   000      AUX   074',22,47);
    for(let j=0;j<2;j++){
      c.strokeStyle=j?'#ff8042':'#5cebd5';c.lineWidth=5;c.beginPath();
      for(let i=0;i<480;i++)c.lineTo(16+i,100+87*j-j*48*Math.exp(-(((i%122)-56)**2)/140)*sin(i%122*.3));
      c.stroke();
    }
  });
  const display=new T.MeshBasicMaterial({map:monitor});
  for(const s of sides)for(let i=0;i<3;i++){
    const x=s*6.4,z=-8-i*8;
    shade(x,z,4.7,4.7);
    solid(x,3.54,z,2.92,7.08,2.92,null,'glass');
    solid(x+s*1.93,3.54,z,1,7.08,3.8,white);
    for(const sign of sides){
      box(x+s*.78,3.54,z+sign*1.42,.69,7.08,.23,steel);
      box(x+s*.41,3.54,z+sign*1.43,.12,6.6,.12,strips);
      for(const y of [.68,6.45]){
        box(x,y,z+sign*1.17,2,.86,.51,dark);
        box(x,y,z+sign*1.44,1.8,.65,.04,enamel);
      }
    }
    for(const [y,h,m] of [[.56,1.12,white],[1.15,.09,teal],[3.48,4.56,brine],[5.84,.11,teal],[6.47,1.16,white]]){
      mesh(drum,m,x,y,z).scale.y=h;
    }
    for(const a of [-.8,.8])box(x-s*1.05,3.5,z+a,.18,5,.17,steel);
    box(x+s*.92,3.5,z,.18,4.8,2,teal);
    for(let j=0;j<7;j++){
      const r=.85-j*.067;
      const o=mesh(sphere,tissue,x-.24*s+sin(j)*.19,4.46-j*.39,z+cos(j*.7)*.32);
      o.scale.set(r*.73,r*.89,r);o.rotation.z=s*j*.13;
    }
    for(let j=0;j<5;j++){
      const path=new T.CatmullRomCurve3(Array.from({length:13},(_,k)=>V(x+.81*sin(k*.54+j),1.2+.38*k,z+.81*cos(k*.54+j))));
      mesh(new T.TubeGeometry(path,20,.045+j*.013,6,false),j===3?gold:tissue,0,0,0);
    }
    panel('0'+(2*i+(s>0?2:1)),x,.68,z+1.473,1.45,.64,'#073847');
    box(x-s*1.4,1.9,z,.1,.86,1.63,black);
    mesh(new T.PlaneGeometry(1.48,.74),display,x-s*1.46,1.9,z).rotation.y=-s*PI/2;
    glow(x-s*1.46,4,z,4,7);
  }
  // Suspended operating lamp, concentric rims and recessed lenses.
  for(const [r,m] of [[1.6,steel],[1.86,strips],[2.1,dark],[3.04,enamel],[3.2,strips]]){
    mesh(new T.TorusGeometry(r,.104,8,64),m,0,12.7,-16).rotation.x=PI/2;
  }
  for(let i=0;i<32;i++){
    const a=i*PI/16;
    box(sin(a)*2.56,12.71,-16+cos(a)*2.56,.31,.25,.81,i%4?strips:dark,0,0,a);
  }
  solid(0,12.8,-16,6.55,.4,6.55,null,'trim');
  for(const x of [-3.6,3.6]){
    solid(x,.58,-17,1.34,1.16,3.35,steel);
    box(x,1.13,-17,1.38,.12,3.4,enamel);box(x,1.2,-17,.85,.1,2.9,dark);
    box(x,1.31,-18,.77,.19,.68,enamel);
    shade(x,-17,1.7,3.7);
  }
  // Quarantine wall. The vent and the breakaway pane both pass a full suit.
  const wall=(x1,x2,y1,y2,m=white)=>solid((x1+x2)/2,(y1+y2)/2,-32,x2-x1,y2-y1,.8,m);
  wall(-11,-2.5,0,6);wall(2.5,4,0,6);wall(9,11,0,6);wall(4,9,4.28,6);wall(-2.5,2.5,4,6,dark);
  wall(-11,-9,6,11);wall(-5,-3,6,11);wall(3,11,6,11);wall(-11,11,11,13,dark);
  wall(-9,-5,6,6.5,dark);wall(-9,-5,10.5,11,dark);
  // A suspended service panel gives both upper passages a common foothold.
  // Its face is reachable from the retracted intake even at the edge of the desk.
  solid(-4.35,8,-22.3,.3,2.3,2.2,steel);
  for(const z of [-21.4,-23.2]){
    box(-4.18,8,z,.05,1.93,.07,ice);
    solid(-4.35,11.075,z,.09,3.85,.09,dark,'rail');
  }
  panel('04',-4.18,8,-22.3,1.6,.89,'#bafef7',PI/2);
  // Extend the sill and the archive service shelf to take a full pair of boots.
  for(const [x,y,z,w,d] of [[-7,6.5,-32,4,1.6],[0,6,-32,6,1.6],[0,6.4,-42.3,2.7,3.2]]){
    solid(x,y-.12,z,w,.24,d,steel);
    box(x,y-.08,z+d/2+.01,w,.045,.02,ice);
  }
  const supplies=ammoCases(kit,[[2.85,0,-12],[-2.8,0,-27],[3,0,-39]]);
  const vents=ducts(kit,true),cover=emergencyCover(kit);
  const gate=shipGate(kit,-32,2.5);
  panel('MEDICAL   /   RESEARCH',0,11.98,-31.57,13,1.4);
  panel('04',6.99,8.5,-31.57,10,4.4,'#c8efeb');
  panel('QUARANTINE',0,5,-31.56,4.7,.75,'#ffc175');
  panel('RETURN   /   LIFT',0,5,-32.44,5,.76,'#ffcf81',PI);
  panel('VENT',-7,5.28,-31.56,3.7,.92);
  for(const s of sides){
    box(-7+s*2.01,8.5,-32,.1,4,.91,teal);
    box(-7,8.5+s*2,-32,4,.1,.91,teal);
    box(3.04*s,8.5,-32,.1,5,.91,amber);
    box(0,8.5+s*2.5,-32,6,.1,.91,amber);
    if(s<0)for(let i=0;i<9;i++)box(s*6.7,.5+.22*i,-31.55,6,.1,.1,dark);
  }
  const pane=solid(...windowPane,6,5,.09,null,'glass');
  const sheet=new T.Group();scene.add(sheet);
  sheet.add(mesh(new T.BoxGeometry(6,5,.09),glass,...windowPane));
  for(const y of [7.7,9.3])sheet.add(mesh(new T.BoxGeometry(6,.06,.1),ice,0,y,-32));
  sheet.add(panel('ISOLATION',0,8.5,-31.92,4,.86,'#fdffff'));
  const shards=[];
  const triangle=new T.CircleGeometry(.23,3);
  for(let i=0;i<38;i++){
    const part=mesh(triangle,ice,0,0,0);
    part.scale.set(.28+.5*Math.abs(cos(i)),.6,1);part.visible=false;shards.push(part);
  }
  // The archive hangs from the rear service rack, above the gravity door.
  solid(0,8.5,-47.75,3.2,3.4,8.5,steel);
  for(const s of sides){
    solid(s*6.85,5,-49.5,6.7,10,5,dark);
    for(let i=0;i<6;i++){
      box(s*6.85,1+i*1.6,-47,6.5,1.46,.08,white);
      box(s*6.85,1+i*1.6,-46.9,4.3,.6,.16,black);
      box(s*6.85,1+i*1.6,-46.81,.98,.11,.04,teal);
    }
  }
  panel('FLIGHT   ARCHIVE',0,11,-51.45,9,1.3);
  // Intake retracts flush with the deck. Its solid follows the screen so the
  // pilot can reach the first foothold and sprint back along the aisle.
  const lamps=[],titles=[],intake=new T.Group();scene.add(intake);
  const housing=solid(0,1.01,-16,2.2,2.02,.92,null,'door');
  housing.carrier=intake;
  const terminal=kit.assembly(intake);
  terminal.box(0,.6,-16,1.9,1.2,.92,white);
  for(const point of [desk,archive]){
    const {y,z}=point,m=bright(0xffbc4b);lamps.push(m);
    const part=point===desk?terminal.box:box;
    part(0,y,z,2.2,1.2,.86,black);
    // A fast approach can put the pilot against either edge of the recorder.
    // Repeat the pulse trace on the end caps so it stays legible from above.
    if(point===archive){
      solid(0,y,z,2.2,1.2,.86,null,'terminal');
      for(const sign of sides){
        mesh(new T.PlaneGeometry(1.35,.67),display,0,y+sign*.605,z).rotation.x=-sign*PI/2;
        mesh(new T.PlaneGeometry(.69,.34),display,sign*1.105,y,z).rotation.y=sign*PI/2;
        box(sign*.93,y,z,.16,1.22,.89,m);
      }
    }
    for(const s of sides)part(s*.97,y,z+.45,.13,1.07,.08,m);
    part(0,y-.53,z+.45,1.95,.082,.08,m);
    const screen=mesh(new T.PlaneGeometry(1.57,.78),display,0,y,z+.44);
    const title=panel(point===desk?'INTAKE':'RECORDER',0,y+.84,z+.44,2.45,.47,'#ffcb78');
    titles.push(title);
    if(point===desk)intake.add(screen,title);
  }
  terminal.finish();
  // Loose charts and droplets have clear columns from deck to ceiling.
  const charts=[];
  const paper=texture(128,180,c=>{
    c.fillStyle='#dfe6de';c.fillRect(0,0,128,180);c.fillStyle='#0d434a';c.fillRect(8,9,112,15);
    for(let i=0;i<14;i++)c.fillRect(8,34+i*10,i%3?112:64,2);
  });
  const chart=new T.MeshBasicMaterial({map:paper,side:T.DoubleSide});
  const page=new T.PlaneGeometry(.25,.35);
  for(let i=0;i<66;i++){
    const o=mesh(i%3?sphere:page,i%3?tissue:chart,(i%2?1:-1)*(1.5+.86*cos(i*7)),.05,-9-(i*7.33)%20);
    if(i%3)o.scale.setScalar(.04+.055*Math.abs(sin(i*3)));
    charts.push(o);
  }
  kit.finish();
  let elapsed=0,broken=0;
  function reset(open=false,stage=0){
    elapsed=stage===2?6:0;broken=0;pane.disabled=open;sheet.visible=!open;gate(1,false,lift);
    for(const o of shards)o.visible=false;
    for(const o of charts)o.position.y=.012;
  }
  function shatter(){
    pane.disabled=true;sheet.visible=false;broken=.001;
    shards.forEach((o,i)=>{
      o.visible=true;o.position.set(2.8*sin(i*19),8.5+2.26*cos(i*7),-32);
    });
  }
  function update(dt,time,player,stage,enemy){
    const failed=player.inBay&&!player.restored;
    if(failed)elapsed+=dt;
    intake.position.y=stage?-2.65*T.MathUtils.smoothstep(elapsed,0,.64):0;
    housing.max.y=Math.max(0,2.02+intake.position.y);
    housing.disabled=housing.max.y===0;
    intake.visible=!stage||elapsed<.64;
    titles[0].visible=stage===0&&player.p.distanceTo(desk)>2.8;
    titles[1].visible=stage<2&&player.p.distanceTo(archive)>2.8;
    const flicker=elapsed<1.25&&sin(elapsed*24)<0;
    const power=failed?(flicker?.03:.36):1;
    ambient.intensity=.16+power*.93;
    strips.color.setHex(failed?0xff5939:0xb9fffa).multiplyScalar(power);
    alert.intensity=failed?75+70*sin(time*4):0;
    operating.intensity=power*150;
    guide.position.copy(stage===0?desk:stage===1?archive:lift).z+=1.7;
    lamps.forEach((m,i)=>m.color.setHex(i<stage?0x48ffca:0xffb543));
    liftDoor(dt,true,player.p);gate(dt,stage===2,player.p,enemy);
    charts.forEach((o,i)=>{
      const floor=i%3?.012:.025;
      if(i%3){
        const size=.04+.055*Math.abs(sin(i*3));
        const rise=T.MathUtils.clamp((o.position.y-floor)*5,0,1);
        o.scale.set(size*(2-rise),.01+rise*(size-.01),size*(1.6-.6*rise));
      }
      o.visible=o.position.distanceToSquared(player.p)>.32;
      if(failed){
        o.position.y=T.MathUtils.damp(o.position.y,floor+2.2+i%9+.38*sin(elapsed+i),.4,dt);
        o.rotation.set(elapsed*.44+i,i*.92,elapsed*.67);
      }else{
        o.position.y=Math.max(floor,o.position.y-dt*7);
        if(o.position.y===floor)o.rotation.set(i%3?0:-PI/2,0,i%3?0:i);
      }
    });
    if(broken){
      broken+=dt;
      shards.forEach((o,i)=>{
        o.visible=broken<3;
        o.position.addScaledVector(V(sin(i)*.6,cos(i),-2+sin(i*3)),dt);
        o.rotation.set(i+broken*3,i*.2,broken*2);
      });
      if(broken>=3)broken=0;
    }
  }
  const anchors=[V(-7,8.5,-32),V(0,1.45,-31.7),windowPane];
  for(let z=-5;z>=-45;z-=5)for(const x of [-3,0,3])for(const y of [1,8.5,12])anchors.push(V(x,y,z));
  const nest={position:V(3,12.05,-24),anchors,junction:windowPane};
  return {supplies,vents,cover,solids:kit.solids,reflect,update,reset,nest,desk,archive,throughGlass,throughHatch,lift,pane,shatter};
}
