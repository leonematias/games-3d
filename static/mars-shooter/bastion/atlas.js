import {convoy} from './convoy.js';
import * as T from 'three';
import {foundry,colossus} from './foundry.js';
import {marine,pivot,walker} from './walkers.js';
import {substation} from './substation.js';
import {atlasBattle} from './atlas-battle.js';
import {atlasAudio} from './atlas-audio.js';
import {assembly,finish} from '../finish.js';
import {bend} from './passengers.js';
import {fitSuit} from './powered-suit.js';

const V=T.Vector3,{PI,sin,cos}=Math,smooth=T.MathUtils.smoothstep;
const $=id=>document.getElementById(id);
const point=o=>o.getWorldPosition(new V());
function chute(seat,g){
  const rig=pivot(seat),a=assembly(finish(g.environment));
  for(let j=0;j<16;j++){
    const angle=j*PI/8;
    a.add(new T.SphereGeometry(4,6,9,angle,PI/8,0,PI*.424),j%4?0xe5d7b4:0xc44419,0,5,0,undefined,a.fabric);
    const line=new T.LineCurve3(new V(cos(angle)*.36,1.35,0),new V(-cos(angle)*3.88,5.95,sin(angle)*3.88));
    a.add(new T.TubeGeometry(line,2,.022,5),0xf2dfbc,0,0,0);
  }
  a.fabric.side=T.DoubleSide;rig.add(a.done());rig.visible=false;
  return rig;
}

export async function atlasChapter(g,team,film,casualty,status,complete,voices,checkpoint,bank){
  const audio=await atlasAudio(g);
  const {camera,keys}=g;
  const field=foundry(g,film),{scene,blasts,hot}=field;
  const frames=[walker(scene,g,team[0],false),walker(scene,g,team[1],true)];
  const [me,reed]=frames,p=me.root.position,r=reed.root.position;
  const runners=team.filter(s=>s.index!==1).map(s=>({...marine(scene,s,'run'),span:2}));
  const vale=marine(scene,team[4],'idle'),canopy=chute(me.seat,g);
  // Vale stands on foot in both the motor pool and the rescue close-up.
  // Give the film double the squad's stance and joint lengths as well.
  vale.soldier=vale.root;vale.index=team[4].index;vale.pose='idle';
  fitSuit(vale,vale.mixer.getRoot());
  const giants=Array.from({length:3},()=>colossus(scene,g.environment));
  const mic=new T.PointLight(0xff8533,0,2);
  scene.add(mic);
  const bugs=[],wave=Array.from({length:212},(_,i)=>({...field.swarm.make(i%5?'small':'medium',i),active:true}));
  const site=substation(g,film,field);
  const battle=atlasBattle(g,field,audio,frames,runners,giants,bugs,fail,transition,voices,site);
  const rescue=convoy(g,field,site,audio,bank,team,bugs,voices,shot,recover,fail);
  const {fx,score}=audio;
  let phase='',time=0,clock=0,flash=0,fade=1,focus=9;
  function shot(eye,look,fov=44,roll=0){
    camera.position.set(...eye);camera.lookAt(...look);camera.rotateZ(roll);
    focus=camera.position.distanceTo(new V(...look));camera.fov=fov;camera.updateProjectionMatrix();
  }
  // A separate sunset scene has its own light and shadow setup. Exercise the
  // real batches once here without touching the input, score or checkpoint.
  function prime(){
    g.music.music.preload(['mars-shooter/leviathan']).catch(()=>{});
    const view=camera.clone(false);
    view.position.set(3,6,19);view.lookAt(0,2,0);
    p.set(-3,0,8);r.set(4,0,4);
    for(const m of frames){m.span=9;m.move(0,0);}
    canopy.visible=giants[0].root.visible=true;
    const sample=wave.slice(0,6);
    sample.forEach((e,i)=>e.root.position.set(i-3,0,1));
    field.begin(.01);
    field.arc(new V(0,2,0),new V(4,3,0));field.ring(p,4);
    field.blood.burst(sample[0]);field.blood.update(.09);
    blasts.burst(r);blasts.update(.18);
    field.finishFrame(.01,0,sample,frames,runners);
    film.grade(scene,view,10,0,0,0,true);
    site.show(true);site.beast.root.visible=true;
    view.position.set(-10,9,-117);view.lookAt(-12,5,-139);
    film.grade(scene,view,20,0,0,0,true);
    site.beast.root.visible=false;
    rescue.prime(view,()=>film.grade(scene,view,12,0,0,0,true));
    site.show(false);
    canopy.visible=giants[0].root.visible=false;
    field.clear();field.begin(0);field.finishFrame(0,0,[],frames,[]);
  }
  function start(leg){
    phase='bay';time=clock=0;status.phase='atlas';status.failure='';
    $('slate').textContent='03    /    FOUNDRY    ·    MOTOR POOL';
    $('sub').hidden=true;score('moving-ridge',.68);
    vale.root.visible=true;vale.root.position.set(.02,0,8.61);vale.root.rotation.y=PI;
    for(const a of runners)a.root.visible=false;
    p.set(-3,0,12);r.set(3,0,12);
    for(const m of frames){m.hp=100;m.span=9;}
    if(leg==='rout'){
      site.show(true);vale.root.visible=false;$('slate').style.opacity=0;
      for(const n of site.nodes)n.broken=true;
      rout();
    }else if(['storm','convoy','loom','leviathan'].includes(leg))recover(leg);
    else if(leg==='blackout'){vale.root.visible=false;interlude(false);}
    else if(leg==='outbound'||leg==='return')fight(leg);
    else bay(0,0);
  }
  function bay(t,dt){
    const rise=smooth(t,10.45,14.84),seal=smooth(t,15.36,16.63),wake=smooth(t,16,18);
    $('slate').style.opacity=Math.min(1,t,4-t);
    fade=smooth(t,0,.71);vale.suit.restore();vale.mixer.update(dt);vale.ready(dt);
    vale.bone('Head').rotation.y=.57*sin(t*.96);
    for(const [i,m] of frames.entries()){
      m.root.rotation.y=(i?.153:-.153)*(1-rise);
      if(!i||t<23)m.move(dt,t,{crouch:.64*(1-wake),energy:wake});
      m.seat.position.set(0,-2.44+rise*2.964,-2.58+1.722*smooth(t,14.38,15.32));
      m.canopy.rotation.x=1.81*(1-seal);
      m.pilot.seat(t+i*.5);
      m.pilot.bone('Head').rotateY((i?-1:1)*(.649*(1-rise)+.064*sin(t*4)));
      m.pilot.bone('Head').rotateX(.064*sin(t*(i?8:3)));
      const base=point(m.seat);
      for(const d of [-1,1]){
        const a=base.clone().add(new V(d*.413,0,.121));
        const b=point(m.body).add(new V(d*.49,.67,-.55));
        field.rod(a,b,.058,new T.Color(0x79726a));
      }
    }
    if(t<4.38)shot([-6+t*.69,.69+t*.24,1.4+t*.47],[0,2.33,10.88],49);
    else if(t<6.86)shot([-1.21,1.44,11.12],[.04,1.52,8.6],33);
    else if(t<8.21)shot([1.69,1.33,6.78],[2.54,1.26,9.34],29);
    else if(t<10.6)shot([-1.52,1.39,6.78],[-2.54,1.25,9.34],31);
    else if(t<15.27)shot([6.99,1.17+3*rise,6.45],[2.6,1.78+2.61*rise,10],48,-.055);
    else if(t<19.71)shot([-4.57,3.1,5.5+wake],[-3,3.98,10.7],39);
    else if(t<23.12)shot([5.81,2.53,5.11],[3,4.18,10.95],41);
    else{
      const u=smooth(t,23.12,26);
      shot([-9+8.59*u,1.7+3.69*u,17+2.61*u],[-.89,3.6-2.37*u,9-12*u],55);
    }
    if(t>23.34&&t<24.41){
      const tip=point(reed.nozzle);
      field.rod(tip,new V(-4+sin(t*57),.27,-26),.046,hot);
      field.muzzle.position.copy(tip);field.muzzle.intensity=50;
      if(Math.floor(t*10)>Math.floor((t-dt)*10))fx('gun');
    }
    if(t>=10.6&&t-dt<10.6||t>=13.3&&t-dt<13.3)fx('lift');
    if(t>=16.63&&t-dt<16.63||t>=17.9&&t-dt<17.9)fx('step');
    if(t>=23&&t-dt<23)fx('roar');
    if(t>=23&&t<26){
      reed.move(dt,t,{speed:3,aim:-.14,kick:t<24.41?.43:0});
      if(Math.floor(t*3)>Math.floor((t-dt)*3)){field.footfall(r);fx('step');}
      r.x=3+6*smooth(t,23,26);reed.root.rotation.y=.45*smooth(t,23,26);
    }
    vale.root.visible=t<19.7;
    r.z=12-9*smooth(t,23,26);
    fade*=1-smooth(t,25.69,26);
  }
  function fight(leg){
    field.begin(0);
    time=0;phase='play';fade=1;flash=0;focus=14;
    $('slate').style.opacity=0;vale.root.visible=false;
    field.clear();battle.start(leg);battle.update(.001);battle.hud();field.finishFrame(.001,clock,bugs,frames,runners);
  }
  function transition(){
    if(phase==='bay'){fight();return;}
    if(phase==='blackout'||phase==='ridge'){
      const leg=phase==='blackout'?'outbound':'return';
      checkpoint(leg);fight(leg);return;
    }
    if(phase==='rout'){recover('storm');return;}
    if(phase==='returning'){finish();return;}
    const leg=battle.report.leg;
    if(leg==='return')rout();else interlude(leg==='outbound');
  }
  function interlude(restored){
    $('slate').style.opacity=0;
    phase=restored?'ridge':'blackout';time=0;keys.clear();battle.hide();audio.quiet();
    field.clear();site.show(true);
    bugs.length=0;bugs.push(...wave);
    for(const m of giants)m.root.visible=false;
    for(const m of frames){m.root.rotation.set(0,0,0);m.hp=85;m.pilot.seat(0);}
    if(restored){
      status.saved.substation=true;
      score('silent-orbit',.65);ridge(0,0);
    }else{
      score('empty-post',.62);blackout(0,0);
    }
  }
  function blackout(t,dt){
    const cross=n=>t>=n&&t-dt<n;
    const open=smooth(t,15.66,19.6),walk=smooth(t,17.35,21);
    p.set(-4,0,35-19*walk);r.set(4,0,34-21*walk);
    site.draw(t,p,open,t<.78||t>.92&&t<1.04);
    if(t===0)$('slate').textContent='ATLAS II     /     INTO THE SWARM';
    $('slate').style.opacity=smooth(t,15.7,17)*(1-smooth(t,19,20.6));
    if(cross(.78)){fx('blast');flash=.31;blasts.burst(new V(13,9,26),1.37);}
    if(cross(1.06)||cross(5.46))fx('alarm');
    if(cross(15.65))fx('gate');
    if(cross(19.58))fx('step');
    if(cross(18.1))fx('rush');
    for(const m of frames)m.move(dt,t,{speed:t>17.2?5:0,onPlant:v=>{field.footfall(v);fx('step');}});
    for(const [j,e] of wave.entries())e.root.position.set(sin(j*1.3)*28,0,-74-j%32+t*1.8);
    if(t<4.8)shot([20-t*3,6+t,10],[10,8,29],54,.07);
    else if(t<8)shot([-5.7,3.1,31.5],[-4,4,34],39,-.08);
    else if(t<11.72)shot([27-t,12,-182],[0,6,-212],44,.063);
    else if(t<14.33)shot([5.6,3.59,31.3],[4,4,33],52,.05);
    else if(t<15.96)shot([0,2,23],[0,4,33],54);
    else{
      const u=smooth(t,15.96,21);
      shot([0,3.7+2.1*u,36.4-7*u**3],[0,3,-28],61,-.043*(1-u));
    }
    fade=smooth(t,0,.34)*(1-smooth(t,20.7,21));
  }
  function ridge(t,dt){
    const cross=n=>t>=n&&t-dt<n;
    const front=-208+241*smooth(t,0,3.78);
    p.set(5,0,-195);r.set(-5,0,-193);
    site.draw(t,camera.position,1,t>3.21,front);
    for(let j=0;j<6;j++)field.smoke(new V(j*11-26,4,-251),t+j,5,0xb56845,6);
    if(cross(.07))fx('thunder');
    if(cross(3.3)){fx('online');flash=.27;}
    if(cross(9.86)){fx('roar');score('moving-ridge');}
    for(const m of frames){m.move(dt,t);m.root.rotation.y=PI*(1-smooth(t,7.2,10.68));}
    for(const [i,m] of giants.entries()){
      m.root.visible=true;m.root.rotation.set(0,0,0);
      const z=-269+Math.max(0,t-8)*4-i%2*8;
      m.root.position.set(17*(i-1),site.height(z),z);m.move(t,1);
    }
    for(const [j,e] of wave.entries()){
      const z=-252-(j%19)*2.78+Math.max(0,t-9)*3.82;
      e.root.position.set(30*sin(j*53.27),site.height(z),z);
    }
    if(t<3.24)shot([10,15,front+24],[0,9,front],64,.16);
    else if(t<6.55)shot([-14+t*2,3+t,2+t],[1,7,30],52);
    else if(t<10.12)shot([-6.77-t*.12,3.64,-187.15],[-5,3.84,-192.1],39,.054);
    else if(t<13.4)shot([6,5,-208-t],[-2,9,-261],40);
    else shot([19-(t-13.4)*6,32-(t-13.4)*4,-288],[0,2,-244],64,-.14);
    fade=1-smooth(t,16.61,17);
  }
  function rout(){
    keys.clear();phase='rout';time=0;battle.hide();audio.quiet();score('one-seat',.66);
    for(const a of runners)a.root.visible=false;
    bugs.length=0;bugs.push(...wave);field.clear();
    for(const o of field.obstacles)o.visible=false;
    for(const m of frames){m.hp=23;m.root.rotation.set(0,0,0);}
    for(const m of giants){m.root.visible=true;m.root.rotation.set(0,0,0);}
    exit(0,0);
  }
  const launchPoint=new V(),launchRotation=new T.Quaternion();
  function exit(t,dt){
    const cross=n=>t>=n&&t-dt<n;
    mic.intensity=0;
    site.draw(t,p,1-smooth(t,1,4),true);
    me.canopy.visible=t<19.78;reed.canopy.visible=true;
    function closeup(m){
      m.pilot.seat(t);
      m.pilot.bone('Head').rotateX(.054*sin(t*3)+.114*smooth(t,17.46,19.4));
      m.pilot.bone('Head').rotateY(.231*sin(t*.93));
      const face=point(m.pilot.bone('Head'));
      face.y+=.09;
      const eye=face.clone().add(new V(.11,.012,-.57).applyQuaternion(m.body.getWorldQuaternion(new T.Quaternion())));
      mic.position.copy(eye);mic.intensity=.37+.12*sin(t*8);
      m.canopy.visible=false;
      shot(eye.toArray(),face.toArray(),62,-.17);
    }
    const fall=smooth(t,4.48,5.46),save=smooth(t,6.81,8.93),launch=smooth(t,19.93,20.82);
    // Stretch the first second of flight, then return to real time before the chute opens.
    const elapsed=Math.max(0,t-20.06);
    const air=elapsed*(.58+.42*smooth(elapsed,0,2.9)),deploy=smooth(t,23,24);
    fade=smooth(t,0,.65)*(1-smooth(t,40.61,41.68));
    p.set(-2,.04,7+2.25*fall);
    me.root.rotation.set(.92*fall,0,.41*fall);
    me.move(dt,t,{damage:.96,crouch:.86*fall,tilt:.38*fall,energy:1-launch});
    r.set(8-9.4*save,0,2.3+1.1*save);
    reed.root.rotation.y=1.39*save;reed.root.rotation.z=.36*smooth(t,9,11);
    reed.move(dt,t,{speed:t>6.81&&t<8.93?5:0,crouch:.83*(1-save)+.64*smooth(t,10,12),damage:1,energy:1-.61*smooth(t,11,14)});
    for(const [i,m] of giants.entries()){
      m.root.position.set(i?(-1)**i*10:-2-5*save,0,i?-21+Math.min(24,t*1.44):-13+17*smooth(t,1,4.51)-3*save);
      m.move(t,i?0:fall-save);m.root.rotation.z=i?0:.87*save;
    }
    for(const [j,e] of wave.entries()){
      const x=sin(j*735.5)*21;
      const v=e.root.position;
      v.set(x,0,Math.min(25,(j%28)*-1.5+Math.min(26,t*1.91)+cos(j*34)*2.64));
      if(t>24.87+v.distanceTo(r)/39){v.y=-12;continue;}
      if(j<23){
        const onto=smooth(t,8+j*.21,11+j*.207);
        v.lerp(new V(r.x+1.55*sin(j*2.4),.88+j%4*.917,r.z+1.61*cos(j*2.4)),onto);
        e.root.rotation.x=-onto;
        if(t>24.9)v.y=-6;
      }
    }
    if(cross(3.86))fx('roar');
    if(cross(4.56)||cross(8.86)){
      fx('blast');flash=.39;blasts.burst(new V(-2,1,t<6?6:2),1.44);
    }
    if(t>7.23&&t<9.55){
      const tip=point(reed.nozzle);
      field.rod(tip,new V(-5,3+sin(t*57),2),.054,hot);
      field.muzzle.position.copy(tip);field.muzzle.intensity=68;
      if(Math.floor(t*10)>Math.floor((t-dt)*10))fx('gun');
    }
    if(t>19.78&&t<20.08){
      field.muzzle.position.copy(point(me.seat));field.muzzle.intensity=54;
    }
    if(cross(19.78)){
      fx('rush');me.canopy.visible=false;scene.attach(me.seat);
      launchPoint.copy(me.seat.position);launchRotation.copy(me.seat.quaternion);
    }
    if(t>=19.78){
      const v=me.seat.position;
      // The gust catches the canopy and carries it out past the fallen pylons.
      const h=air<3?3+21.6*air-3.6*air*air:35.4-(air-3)*3.16;
      v.set(-2+sin(air*.42)*2.29*(1-smooth(air,10,13.8)),Math.max(.42,h),8+Math.min(7,air*2.28)-209*smooth(t,23.6,34.08));
      me.seat.rotation.set(-.19+.17*sin(air*2),sin(air*.71)*.76,.46*(1-launch)+sin(air*1.86)*.19);
      v.lerp(launchPoint,1-launch);
      me.seat.quaternion.slerp(launchRotation,1-launch);
      canopy.visible=deploy>0&&air<14.04;canopy.scale.setScalar(deploy);
      if(air<1.29)field.rod(v,new V(-2,1,8),.29*(1-launch)+.088,hot);
    }
    if(cross(20.09)){fx('blast');flash=.59;blasts.burst(new V(-2,2,8),1.61);}
    if(cross(20.88)){audio.underwater(true);fx('ring');}
    if(cross(23.68))fx('rush');
    if(cross(24.87)){
      casualty(1,true);reed.root.visible=false;flash=.93;fx('blast');blasts.burst(r,2.97);
      for(const m of giants)m.root.visible=false;
    }
    if(t>24.87&&t<26.43)field.discharge(r,[],46,(t-24.87)/1.56,t);
    if(cross(25.37)||cross(25.83))blasts.burst(new V(3*sin(4*t),0,4*cos(t*3)),2.7);
    if(cross(26.44)){audio.underwater(false);fx('blast');}
    if(cross(27.42)){casualty(5,true);blasts.burst(new V(14,8,30),2.94);fx('blast');}
    const v=point(me.seat);
    if(t<3.87)shot([4.57,3.83,-3+t*.49],[8,3.78,1.42],37,.08);
    else if(t<6.92)shot([-10,1.73+fall,10+2*fall],[-2,3.1,4.6],53,-.18*fall+.073*sin(t*70)*(1-save)*fall);
    else if(t<10)shot([3,1.24,11],[-2+6*(1-save),3.47,2.4],52,.083);
    else if(t<12.11||t>14.37&&t<16.26)closeup(me);
    else if(t<19.78){
      closeup(reed);
    }else if(t<22.72)shot([6,4.6+v.y*.54,12],[v.x,v.y+.4,v.z],57,-.24);
    else if(t<24.7)shot([v.x-11,v.y+3,v.z+12],[v.x,v.y+4,v.z],54,.14);
    else if(t<29.14)shot([14+air,35,28+air],[-1,2,6+smooth(t,26.5,29)*14],54,-.13);
    else{
      const settle=smooth(t,32.5,34.22);
      shot([v.x+4.62,v.y+1.71+1.35*settle,v.z-5.31],[v.x,v.y+1.48,v.z],44,-.12+.11*settle);
      rescue.flight(t,v);
      if(cross(34.08)){fx('step');flash=.48;}
      fade=1-smooth(t,34.15,34.58);
    }
  }
  function recover(next){
    keys.clear();audio.quiet();audio.underwater(false);battle.hide();
    phase=next;time=0;fade=1;flash=mic.intensity=0;
    if(next==='returning'){
      rescue.hide();site.show(true);score('one-seat',.61);arrival(0,0);return;
    }
    if(['storm','convoy','loom','leviathan'].includes(next)){
      casualty(1,true);casualty(5,true);checkpoint(next);
    }
    for(const actor of [...frames,...giants,...runners,vale])actor.root.visible=false;
    me.seat.visible=canopy.visible=false;
    rescue.enter(next);rescue.update(0,0);
  }
  function arrival(age,dt){
    // Keep the original edit timings relative to Vale's first word.
    const t=age+33.6;
    if(age===0)audio.say('tanks',0);
    if(age>=3.7&&age-dt<3.7)audio.say('hand',age);
    fade=1-smooth(t,40.61,41.68);
    site.draw(t,new V(-2,4,38.53),1,true);
    const up=smooth(t,38.31,40.78),reach=smooth(t,36.28,38.34);
    vale.root.visible=true;vale.root.position.set(-2,4,38.53);vale.root.rotation.y=.02;
    const lean=reach*(1-up);
    vale.suit.restore();vale.mixer.setTime(t);vale.ready(dt,{brace:lean,look:0});
    vale.bone('Spine').rotateX(.23*lean);
    vale.bone('Spine2').rotateY(-.18*lean);
    vale.bone('Head').rotateX(.38*(1-up));
    bend(vale.bone('RightArm'),vale.bone('RightForeArm'),new V(-.43,-1,.22+reach*.91));
    bend(vale.bone('RightForeArm'),vale.bone('RightHand'),new V(.32,-.36-.37*reach,.76));
    bend(vale.bone('LeftArm'),vale.bone('LeftForeArm'),new V(.38+.18*lean,-1,-.19));
    bend(vale.bone('LeftForeArm'),vale.bone('LeftHand'),new V(-.09,-1,.32));
    vale.suit.armor(lean);
    shot([-2.24,4.39+1.32*up,40.11+.21*up],[-2,5.32+.31*up,38.56],58,.42*(1-up));
  }
  function close(){
    rescue.hide();battle.hide();keys.clear();audio.quiet();audio.underwater(false);
    phase='';field.clear();$('slate').style.opacity=0;
  }
  function finish(){
    close();casualty(1,true);casualty(5,true);complete();
  }
  function fail(message){
    const retry=rescue.active?'RETRY ESCAPE':'RETRY ATLAS';
    close();phase='lost';status.failure=message;
    document.body.classList.remove('cinematic');g.hurt(200);
    $('primary').textContent=retry;
  }
  function update(dt){
    if(dt<=0)return;
    const prev=time;clock+=dt;time+=dt;field.begin(dt);
    flash=Math.max(0,flash-dt*2.73);audio.update(time);
    if(rescue.active){
      rescue.update(time,dt);
      if(phase==='lost')return;
    }else if(phase==='returning'){
      if(time>=8.1){finish();return;}
      arrival(time,dt);
    }else if(phase==='play'){
      battle.update(dt);
      if(phase==='lost')return;
      if(phase==='play')battle.hud();
    }else{
      audio.line(prev,time,phase);
      if(phase==='bay'){
        if(time>=26)fight();else bay(time,dt);
      }else if(phase==='blackout'){
        if(time>=21)transition();else blackout(time,dt);
      }else if(phase==='ridge'){
        if(time>=17)transition();else ridge(time,dt);
      }else if(time>=34.6)recover('storm');else exit(time,dt);
    }
    field.finishFrame(dt,clock,bugs,frames,runners,rescue.active?camera.position:undefined);
  }
  function input(code){
    if(rescue.active)rescue.input(code);
    else if(phase==='play'){
      if(code==='Digit5')battle.thunderclap();
      else if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(code))keys.add(code);
    }else if(code==='Enter'){
      transition();
    }
    return true;
  }
  return {start,prime,update,input,resume:audio.resume,get active(){return !!phase;},get phase(){return phase;},
    get tip(){return rescue.active?rescue.tip:null;},
    get report(){return rescue.active?rescue.report:battle.report;},get time(){return time;},
    render(){film.grade(scene,camera,focus,clock,flash,fade,phase==='play'||rescue.live);}};
}
