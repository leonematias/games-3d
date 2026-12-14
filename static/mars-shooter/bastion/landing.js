import {fitSuit} from './powered-suit.js';
import {setRamp} from '../rescue-craft.js';
import * as T from 'three';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {animate} from './battle.js';
import {bend} from './passengers.js';
import {tide} from './tide.js';
import {fronts} from './lines.js';

const {sin,cos,PI}=Math,{smoothstep:s,lerp}=T.MathUtils,V=T.Vector3;
const north=fronts[0];

function standIn(template,parent){
  const soldier=clone(template.soldier);
  parent.add(soldier);
  const model=soldier.getObjectByName('mixamorigHead');
  const mixer=new T.AnimationMixer(soldier);
  soldier.getObjectByName('equip_energy_rifle').visible=false;
  return {soldier,mixer,head:model,animations:template.animations};
}

export function landing(g,team,soil,frame,key,foley){
  const {scene,world,actors,camera}=g;
  const fort=world.colony,f=fort.floor,d=fort.deck;
  const gear=new T.Group(),yard=new T.Group(),ladder=new T.Group();
  scene.add(gear);gear.add(yard,ladder);gear.visible=false;
  const mass=tide(gear,world,soil);
  const commander=standIn(team[6],gear);
  commander.index=10;fitSuit(commander,commander.soldier.children[0],foley);
  // The commander has two brass bars instead of a duplicated crew number.
  commander.soldier.traverse(n=>{
    if(n.geometry?.type==='PlaneGeometry'&&n.material.opacity===.82)n.visible=false;
  });
  const steel=new T.MeshStandardMaterial({color:0x56636b,metalness:.5,roughness:.54});
  const rubber=new T.MeshStandardMaterial({color:0x12181e});
  const amber=new T.MeshBasicMaterial({color:new T.Color(3.8,.63,.04)});
  const box=(parent,mat,x,y,z,w,h,l)=>{
    const m=new T.Mesh(new T.BoxGeometry(w,h,l),mat);
    m.castShadow=m.receiveShadow=true;m.position.set(x,y,z);parent.add(m);return m;
  };
  for(const side of [-1,1]){
    const shoulder=commander.soldier.getObjectByName('mixamorig'+(side<0?'Left':'Right')+'Arm');
    for(const h of [.023,.061])box(shoulder.getObjectByName('Pauldron'),amber,side*.142,h,0,.008,.016,.09);
  }
  ladder.position.set(-6,d,north+2.59);
  for(const sign of [-1,1]){
    box(ladder,steel,.32*sign,-2.05,0,.068,5.92,.08);
    box(ladder,amber,.32*sign,.64,0,.074,.17,.084);
  }
  for(let i=0;i<15;i++)box(ladder,steel,0,-4.82+i*.34,0,.63,.046,.08);
  // The inner gate is several minutes' walk from Finn's lookout at Range.
  yard.position.set(8,f,-11);
  const shutter=new T.Group();yard.add(shutter);
  for(const x of [-2.68,2.68]){
    box(yard,steel,x,2.1,-5,.4,4.2,.86);
    box(yard,amber,x,2.5,-4.55,.07,1.52,.05);
  }
  box(yard,steel,0,4.32,-5,6,.33,.87);
  box(yard,rubber,0,2,-5.58,5.2,4,.15);
  for(let i=0;i<11;i++)box(shutter,steel,0,i*.362+.17,-5,5,.35,.18);
  for(const [x,z,a] of [[-2,-3.8,1.4],[1.6,-3.55,-.8],[3.6,-1.6,.15],[-2.9,1,1.8],[-.95,2.25,-.93],[-1.38,-2.1,1.27],[4.5,1,2.72]]){
    const body=standIn(team[6],yard);
    body.soldier.position.set(x,.08,z);body.soldier.rotation.set(0,a,0);
    animate(body,'dead_idle',true);body.mixer.setTime(a+3);
    body.soldier.traverse(o=>{
      if(!o.isMesh||!o.material?.isMeshStandardMaterial||o.material.metalness===1)return;
      const m=o.material.clone();m.color.setHex(0xc6baa2);m.metalness=.19;o.material=m;
    });
  }
  const bug=actors.spawnEnemy('medium',3);
  yard.add(bug.root);bug.root.position.set(-.98,.27,-.25);
  bug.root.rotation.set(.09,2.38,-.34,'YXZ');bug.root.scale.setScalar(.76);
  bug.play('death',true);bug.mixer.update(4);
  const beacon=new T.Group();yard.add(beacon);beacon.position.set(.16,0,.85);
  box(beacon,rubber,0,.09,0,.39,.18,.28);
  box(beacon,steel,0,.156,0,.4,.036,.285);
  box(beacon,rubber,-.135,.32,0,.016,.38,.016);
  const bulb=box(beacon,amber,0,.212,0,.13,.08,.126);
  for(const sign of [-1,1]){
    box(beacon,steel,.174*sign,.1,0,.043,.197,.31);
    for(let j=0;j<5;j++)box(beacon,steel,sign*.096,.05+.018*j,.14,.095,.007,.008);
    box(beacon,steel,sign*.082,.198,0,.015,.055,.192);
    box(beacon,steel,0,.198,sign*.091,.162,.05,.015);
  }
  const cap=new T.Mesh(new T.CylinderGeometry(.077,.088,.019,12),rubber);
  cap.position.y=.259;beacon.add(cap);
  const flange=box(beacon,steel,-.135,.247,0,.039,.126,.041);
  flange.rotation.y=.34;
  const flash=new T.PointLight(0xff7a19,2,2);beacon.add(flash);flash.position.y=.38;
  const torch=new T.SpotLight(0xdcf6ff,12,4,.26,.42);
  yard.add(torch,torch.target);
  const probe=box(yard,rubber,0,0,0,.08,.08,.23);
  const beam=box(probe,new T.MeshBasicMaterial({color:0xf0ffff}),0,0,.121,.058,.061,.016);
  const shadow=new T.Mesh(new T.CircleGeometry(1,36),new T.MeshBasicMaterial({map:world.glow,color:0x120b11,transparent:true,opacity:.92,depthWrite:false}));
  shadow.scale.set(6,4,1);shadow.position.set(-1,.023,.14);shadow.rotation.x=-PI/2;yard.add(shadow);
  const glass=new T.Group();camera.add(glass);
  // A camera-mounted canopy and sill move against the horizon as Seven banks.
  const sill=box(glass,rubber,0,-.328,-.62,2,.14,.18);
  for(const sign of [-1,1]){
    box(glass,steel,.51*sign,.03,-.63,.048,.91,.09).rotation.z=sign*.32;
    for(let i=0;i<7;i++)box(sill,i%3?steel:amber,sign*(.24+.032*i),.07,0,.018,.008,.02);
  }
  glass.visible=false;
  if(!camera.parent)scene.add(camera);
  const ferries=new T.Group();gear.add(ferries);
  const dust=Array.from({length:40},(_,i)=>{
    const m=new T.Sprite(new T.SpriteMaterial({map:world.glow,color:0xcb7549,depthWrite:false,transparent:true}));
    ferries.add(m);return m;
  });
  let frameDt=0;
  function mark(soldier,x,y,z,yaw,pose='idle',options={}){
    const body=soldier.soldier;body.visible=true;
    body.position.set(x,y,z);body.rotation.set(0,yaw,0);
    if(soldier.pose!==pose)animate(soldier,pose,true);
    if(options.ladder){soldier.suit.prepare();return;}
    soldier.ready(frameDt,options);
  }
  function close(soldier,angle,radius,dy=0,angleOfView=34){
    const p=soldier.head.getWorldPosition(new V());
    frame([p.x+sin(angle)*radius,p.y+dy,p.z+cos(angle)*radius],[p.x,p.y+.048,p.z],angleOfView);
    key.position.set(p.x+sin(angle+.95),p.y+.48,p.z+cos(angle+.95));key.intensity=3;
  }
  function pad(t){
    if(t<54){
      scene.fog.density=.0062;
      glass.visible=true;
      const u=(t-45)/9,z=-140+u*129;
      frame([8+14*sin(u*PI),f+45-23*u,z],[0,f+2,z+46-25*u],62,-.15+.26*u);
      return;
    }
    const lift=s(t,70.65,75.6),e=305+Math.min(3,t-58.25);
    fort.arrival(t<70?e:307.4-21*lift);
    const p=fort.ship.position;
    if(t<58.25)p.y+=9*(1-s(t,54,58.25));
    setRamp(fort.hatch,s(t,58.25,60.58)-s(t,69.25,70.65));
    if(t>=70)p.set(24*lift,f+54*lift,-64*lift);
    for(const [i,m] of dust.entries()){
      const u=(i*.67+t*.54)%1,a=i*7.21,r=2+u*12;
      m.position.set(r*sin(a),f+.3+u,r*cos(a));
      m.scale.set(10+u*9,1+u*4,1);
      m.material.opacity=.65*(1-u)*Math.max(0,1-(p.y-f)/16);
    }
    // Everyone rides the descent. The hatch reveals two files already on
    // the cabin floor, then the rear rows follow through the same threshold.
    key.position.set(p.x,p.y+2.42,p.z+3.38);key.intensity=.39*s(t,58.62,60.2);
    for(const [i,soldier] of team.entries()){
      const row=Math.floor(i/2),sign=i%2?1:-1;
      const age=t-60.62-row*.16-(i%2)*.075;
      const travel=2.58*Math.max(0,age)*(1-.5*Math.exp(-Math.max(0,age)*5));
      const lane=2.83-row*1.14+travel;
      const out=s(lane,6.3,14.9),corner=Math.max(0,lane-6.3);
      const z=Math.min(6.3,lane)+2.24*(1-Math.exp(-corner/2.24))+sin(i*4)*1.4*out;
      const y=f+.03+.3*(1-T.MathUtils.clamp((z-3.7)/3.4,0,1));
      const x=sign*(.74+out*(6+i*.49));
      mark(soldier,x,age<0?p.y+.33:y,z,sign*(1.53-.18*sin(i*4))*s(lane,6.3,9.5),
        age<0?'idle':out<1?'run':'look_around',{
          carry:true,brace:Math.exp(-Math.abs(t-58.28)*6)+.61*Math.exp(-Math.abs(age+.09)*6),
          look:sign*(.07+.38*s(lane,7,9)-.24*out)
        });
    }
    if(t<58.3)frame([14-(t-54)*1.7,f+2.1,12],[0,p.y+1.22,0],51,-.028);
    else if(t<63.4)frame([2.72-(t-58)*.52,f+1.22,9.66],[0,f+1.42,3.55],53);
    else if(t<66.8){
      const u=(t-63.4)/3.4;
      frame([-4-6*u,f+1.39,11],[-4-5*u,f+1.26,6.4],48);
    }else if(t<70.2)frame([-14,f+2.3,14],[-1,f+1,1],49);
    else frame([-6,f+1.4,9],[p.x,p.y+1,p.z],48-21*lift,.04);
  }
  function search(t){
    yard.visible=true;shutter.position.y=s(t,75.7,77.9)*3.76;
    // Track from the silent gate across the bodies to the last transmission.
    const shiver=t<99.65?0:Math.exp(-(t-99.65)*1.34);
    key.position.set(7.61,f+2.2,-10.17);key.intensity=2.5+shiver*8;
    const u=s(t,81,86);
    mark(team[6],6.64,f,-15.12,PI,t<77.85?'interact':'idle');
    mark(team[7],9.53,f,-15.12,PI,t<77.85?'interact':'look_around');
    mark(team[8],11.24,f,-7.88-u*1.23,-2.4,u<1?'walk':'idle');
    mark(team[4],10.24,f,-11.45,lerp(-.85,2.83,s(t,99.9,101.6)),'idle');
    const kneel=s(t,85.7,87.45);
    mark(team[5],9.36,f,-10.73,-1.86,t<87?'idle':'crouch',{kneel,look:.16*sin(2*t)+.55*shiver});
    mark(team[1],5.61,f,-8.03,2.68,'look_around');
    const halt=s(t,81.2,81.74)-s(t,83.6,84.1);
    team[1].suit.gesture('Left',new V(5.23,f+1.75,-8.37),halt);
    mark(team[2],6.98,f,-7.66,PI,'idle');
    const pulse=t<98.7&&sin(t*9.6)>-.22;
    bulb.visible=pulse;flash.intensity=pulse?2.2:0;
    probe.visible=t>87;beam.visible=probe.visible;
    torch.intensity=t>87?22:0;
    const hand=team[5].soldier.getObjectByName('mixamorigRightHand');
    probe.position.copy(yard.worldToLocal(hand.getWorldPosition(new V())));
    torch.target.position.set(-.65+.39*sin(t*1.3),.56,.52+.2*sin(t));
    probe.lookAt(torch.target.getWorldPosition(new V()));
    torch.position.copy(probe.position);torch.position.y+=.07;
    if(t<78)frame([7.86,f+.82,-12.4],[8,f+1.3,-15.82],55);
    else if(t<81)frame([15,f+7,-6],[8,f+1,-11],50,.045);
    else if(t<85)frame([4.54,f+1.06+.65*u,-12.85],[9.42,f+.48,-11.7],61,-.042);
    else if(t<87)close(team[1],2.48,1.35);
    else if(t<91.7)frame([8.78,f+.62,-9.30-(t-87)*.069],[8.12,f+.183,-10.2],32,.028);
    else if(t<96)frame([7.47+(t-91.7)*.095,f+.87,-8.01],[8.05,f+.69,-11.02],45,-.019);
    else if(t<99.65)frame([8.32,f+1.04,-9.83],[9.12,f+1.16,-10.83],37);
    else{
      const tremor=.088*Math.exp(-(t-99.65)*1.54)*sin(58*t);
      frame([9.23,f+1.28+tremor,-9.14],[10.23,f+1.56,-11.41],39,tremor);
      beacon.position.y=Math.abs(tremor);
    }
  }
  // The ladder bends are manual overrides. Constant animation tracks can
  // keep their last rotation when the same idle clip continues on the wall.
  let climbing=false;
  function climb(t){
    climbing=true;
    ladder.visible=true;
    // One rung per weight transfer. The other boot stays on its rung
    // while the free boot passes it. Hands move on the opposite beat.
    const finn=team[9],steps=13*T.MathUtils.clamp((t-103)/5.8,0,1);
    const u=steps%1,step=Math.floor(steps),advance=s(u,.09,.91);
    const a=(step+advance)/13,phase=a*PI*13;
    mark(finn,-6,d-5+4.42*a,north+3.01,PI,'idle',{ladder:true});
    for(const side of ['Left','Right']){
      const k=side==='Left'?1:-1,swing=(k===1)===(step%2===0);
      const boot=step+(swing?2*advance-1:0);
      const hand=step+5+(swing?0:2*s(u,0,.78)-1);
      const rung=new V(-6-.23*k,d-4.82+hand*.34,north+2.643);
      if(hand>14)rung.set(-6-.32*k,Math.min(d+.74,rung.y),north+2.64);
      const foot=new V(-6-.165*k,d-4.68+boot*.34,north+2.74+(swing?.13*sin(PI*advance):0));
      finn.suit.climb(side,rung,foot);
    }
    finn.suit.curl(.52);finn.suit.armor(.5+.5*cos(phase*2),.08*sin(phase));
    if(t<106.4)frame([-7.2,d-3.46+3.21*a,north+5.22],[-6,d-3.74+4.28*a,north+2.84],46,.033);
    else close(finn,1.85,1.54,.18,43);
  }
  function wall(t){
    const finn=team[9];
    if(climbing){animate(finn,'idle',true);climbing=false;}
    const crowd=t<120||t>=143.7&&t<148.6;
    if(crowd){
      mass.draw(t<120?t:120+(t-143.7)*.88);scene.fog.density=.0044;
    }
    const x=-5.4;
    mark(finn,x,d,north+.82,PI-2.46*s(t,116.8,120),'idle');
    if(t<112.55){
      const arm=id=>finn.soldier.getObjectByName('mixamorig'+id);
      bend(arm('RightArm'),arm('RightForeArm'),new V(.04,-.24,-.23));
      bend(arm('RightForeArm'),arm('RightHand'),new V(.07,.18,-.23));
    }
    if(t<120){
      if(t<112.55){
        const u=s(t,109,112.55);
        frame([x+.42+u*.34,d+1.86+u*.59,north+1.99],[x+1.38,d+1.13,north-10],59,-.018);
      }else if(t<117.4||t>=118.85){
        const u=(t-112)/8;
        frame([14-u*22,d+10+u*9,north-1-10*u],[0,d+1,north-71],54,-.062+.059*u);
      }else close(finn,1.45,1.33,.12,35);
      return;
    }
    const leader=commander;
    const approach=s(t,135.8,137.7)-s(t,143.2,145.1),address=s(t,149.1,152.9);
    mark(leader,-4.45-.36*approach+.46*address,d,north+1.67-.32*approach-.14*address,
      -2.2+s(t,143,154)*3.79+1.55*s(t,161.2,162.7),t<143?'idle':t<161?'talk':'point');
    const contact=s(t,137.1,137.85)-s(t,142,142.8);
    if(contact){
      const shoulder=finn.soldier.getObjectByName('mixamorigRightArm');
      const target=shoulder.getWorldPosition(new V()).add(new V(.025,.064,.121));
      leader.suit.gesture('Left',target,contact);
      leader.suit.armor(.25*contact);
    }
    for(const i of [0,1,2,3,4,5,6,7,8]){
      const member=team[i],side=member.home.x>-4?1:-1;
      const u=s(t,120+i*.25,125+i*.2);
      const a=-4+side*(1.8+[1,2,4,3,0,3,1,2,5][i]*1.15+(1-u)*4);
      const z=north-.86+sin(i*34)*.72;
      const turn=s(t,135+i*.22,139+i*.22)-s(t,161+i*.21,164+i*.21);
      const start=162.3+(i*7%9)*.103,go=s(t,start,166.7);
      const moving=go>0&&go<1;
      const yaw=moving?Math.atan2(member.home.x-a,member.home.z-z):
        u<1?-side*PI/2:PI+side*turn*2.07;
      mark(member,lerp(a,member.home.x,go),d,lerp(z,member.home.z,go),yaw,
        u<1||moving?'run':t<start?'idle':'aim',{carry:true,brace:.5*Math.exp(-Math.abs(t-start)*6)});
    }
    if(t<123)close(leader,-1.48,1.65,-.23,44);
    else if(t<127.45)close(team[4],2.43,1.57,-.1);
    else if(t<130.3)close(leader,-2.57,1.4);
    else if(t<137.4){
      const u=(t-130.3)/7.1;
      frame([-12+u*7,d+1.25,north+2.13],[-3,d+1.36,north-.7],44);
    }else if(t<140.1)frame([-6.15,d+1.65,north+2.52],[-5.13,d+1.57,north+1.07],37);
    else if(t<143.7)close(leader,-2.82,1.37,-.045);
    else if(t<148.6)frame([0,d+6,north-3],[0,d+1,north-48],44-.86*(t-144));
    else if(t<152)frame([-2.25,d+1.56,north-.21],[-4.41,d+1.37,north+1.61],41);
    else if(t<155)close(team[2],1.32,1.55,.1,36);
    else if(t<159.8)frame([-2.56-(t-155)*.084,d+1.19,north+1.78],[-3.99,d+1.53,north+1.53],39,-.018);
    else if(t<162.4)close(leader,1.34,1.3,-.18,36);
    else if(t<165.2)frame([-4,d+2.53,north-6],[-4,d+1.17,north],49);
    else if(t<166.95)close(finn,.24,1.24,.04,36);
    else{
      const u=s(t,166.95,168);
      frame([0,d+1.72,north+1-u],[0,d+1.72,north-8],58+12*u);
    }
  }
  function draw(t,dt){
    gear.visible=true;
    yard.visible=ladder.visible=commander.soldier.visible=glass.visible=false;
    ferries.visible=t>=54&&t<75;
    mass.hide();
    for(const s of team)s.soldier.visible=false;
    frameDt=dt;commander.suit.restore();commander.mixer.update(dt);
    if(t<75)pad(t);
    else if(t<103)search(t);
    else if(t<109)climb(t);
    else wall(t);
    world.update(camera.position,dt,t);
  }
  function clear(){
    climbing=false;gear.visible=glass.visible=false;mass.hide();fort.arrival(0);
    for(const s of team){
      s.soldier.visible=true;s.soldier.rotation.set(0,s.homeYaw,0);
      s.soldier.position.copy(s.home);animate(s,'aim',true);s.ready?.();
    }
  }
  return {draw,clear};
}
