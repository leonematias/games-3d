// The countdown belongs to the raised limb. Turning the camera never pauses it.
import * as T from 'three';
import {leviathan} from './leviathan.js';

const V=T.Vector3,{sin,cos,PI}=Math,{clamp,smoothstep:smooth}=T.MathUtils;
// Organ, warning, hull cost, shots per opening, seconds exposed, total beat length.
// The eye attacks each need two distinct hits of sustained fire within one deadline.
const attacks=[
  ['mouth','Bite',25,13,4.15,6.55],
  ['claw-1','Left hook',15,12,3.85,6.15],
  ['claw1','Right hook',15,12,3.6,5.9],
  ['throat','Acid sac',20,15,3.45,5.75],
  ['eyes','Both eyes',35,7,3.85,6],
  ['claw1','Right hook',15,13,2.85,4.96],
  ['claw-1','Left hook',15,13,2.72,4.8],
  ['eyes','Both eyes',35,8,3.31,5.45],
  ['heart','The heart',100,34,5,7]
];
const final=attacks.length-1;
const catchAt=attacks.slice(0,final).reduce((n,a)=>n+a[5],0);
const delay=i=>i===final?2:.92;
export function pursuit(g,parent,field,audio,ui){
  const bug=leviathan(g,parent),pos=bug.root.position;
  const {camera}=g,broken=new Set(),shower=[];
  const markers=[0,1].map(()=>{
    const el=document.createElement('div');el.className='weakPoint';el.hidden=true;
    el.innerHTML='<i></i><em></em>';ui.append(el);return el;
  });
  const prompt=document.createElement('div');prompt.className='strike';ui.append(prompt);
  let index,start,targets,landed,stagger,killed,sparks,age,time,blow,charge,active;
  const activeTarget=()=>targets.find(n=>n.hits<n.required);
  function begin(i,at){
    index=i;start=at;landed=false;
    const [id,,,required]=attacks[i];
    const ids=id==='eyes'?(i===4?['eye-1','eye1']:['eye1','eye-1']):[id];
    targets=ids.map(part=>({part,hits:0,required,point:bug.at(part),cleared:-10}));
  }
  function reset(){
    stagger=sparks=-10;killed=false;shower.length=0;broken.clear();
    begin(0,0);markers.forEach(m=>m.hidden=true);prompt.hidden=true;
    field.bulb.color.setHex(0x26ceff);bug.hide();
  }
  reset();
  function step(pt,i){
    field.footfall(pt,1.5);
    if(!i)audio.fx('stamp');
  }
  function position(t,dt,p){
    time=t;
    if(t>=start+attacks[index][5]&&index<final)begin(index+1,start+attacks[index][5]);
    age=t-start;
    const [part,,,,window]=attacks[index],wind=delay(index);
    const grip=smooth(t,catchAt,catchAt+1.86);
    if(t>=catchAt&&t-dt<catchAt)audio.say('caught',t);
    const open=smooth(age,0,wind);
    const strike=smooth(age,wind+window-.48,wind+window+.12);
    const retreat=1-smooth(age,wind+window+.14,wind+window+1.16);
    const stun=Math.max(0,1-(t-stagger)/1.19);
    const exposed=!!activeTarget();
    active=age>=wind&&age<wind+window&&exposed;
    charge=clamp((age-wind)/window,0,1);
    blow=exposed?strike*retreat:0;
    const lift=open*(exposed?retreat:stun);
    const surge=(1.56*open*retreat+(part==='throat'?1.1:5.53)*blow)*(exposed?1:stun);
    const drift=sin(t*.81)*2.52+sin(t*1.81)*.51;
    pos.set(p.x+(1-grip)*drift,0,p.z-T.MathUtils.lerp(15.94-surge+3.2*stun+sin(t*2.1)*.46,10.63,grip));
    bug.root.rotation.y=-(1-grip)*drift*.048;
    bug.move(t,dt,{part,lift,bite:blow,grip,stun,broken,step});
    for(const n of targets)n.point.copy(bug.at(n.part));
    if(age>=wind&&age-dt<wind)audio.fx(part==='throat'?'hiss':'windup');
    if(age>=wind+window&&!landed&&exposed){
      landed=true;audio.fx('hit');audio.fx('blast');
      return attacks[index][2];
    }
    if(part==='throat'&&exposed&&!landed&&charge>.78){
      const from=targets[0].point;
      for(let i=0;i<11;i++){
        const u=clamp((charge-.78)*4.75-i*.035,0,1);
        const v=from.clone().lerp(camera.position,u);
        v.y+=1.2*sin(u*PI);v.x+=.12*sin(i+t*32);
        field.rod(v,v.clone().add(new V(.06,.02,.25)),.19-i*.009,new T.Color(.5,3,.016));
      }
    }
    if(grip>.9){
      const h=bug.at('heart');
      field.bulb.position.copy(h).add(new V(0,0,.35));field.bulb.color.setHex(0xff5211);field.bulb.intensity=4+3*sin(13*t);
      if(Math.floor(t*2.3)!==Math.floor((t-dt)*2.3))audio.fx('pulse');
    }
    return 0;
  }
  function bearing(n,p){return Math.atan2(p.x-n.point.x,p.z-n.point.z);}
  function radius(n){return n.part.startsWith('eye')?.74:n.part==='heart'?1.02:.96;}
  function aim(p,yaw){
    const options=targets.filter(n=>n.hits<n.required);
    const error=n=>Math.abs(bearing(n,p)-yaw);
    options.sort((a,b)=>error(a)-error(b));
    const n=options[0],point=n?n.point:bug.at('mouth');
    const distance=Math.hypot(p.x-point.x,p.z-point.z);
    const locked=active&&n&&error(n)<=Math.atan2(radius(n),distance);
    return {point,distance,lock:locked?n:null};
  }
  function burst(point,big=false){
    field.blood.burst({aimPoint:()=>point,span:big?8:.58});
  }
  // Deflections hit the outer shell. Only the currently exposed markers can score.
  const ray=new T.Raycaster();
  function fire(n,end){
    if(n&&active&&n.hits<n.required){
      end.copy(n.point);n.hits++;
      if(n.hits===n.required){
        burst(n.point,true);bug.shed(n.point);audio.fx('break');
        if(index!==final)audio.fx('wail');
        broken.add(n.part);n.cleared=time;
        if(!activeTarget()){
          stagger=time;active=false;
          if(index===final)killed=true;
        }
      }else if(n.hits%4===1)burst(n.point);
      return true;
    }
    if(time-sparks>.098){
      sparks=time;
      ray.set(camera.position,camera.getWorldDirection(new V()));
      const hit=ray.intersectObject(bug.root,true).find(h=>h.object.parent.visible);
      if(hit){
        end.copy(hit.point);audio.fx('clang');
        for(let i=0;i<9;i++){
          shower.push({p:end.clone(),v:new V(sin(i*4)*6,cos(i*3)*5+2,2+i*.49),life:.19});
        }
      }
    }
    return false;
  }
  function hud(dt){
    camera.updateMatrixWorld();
    const [part,label,,,window]=attacks[index],left=window+delay(index)-age;
    const done=!activeTarget();
    markers.forEach((el,i)=>{
      const n=targets[i];
      el.hidden=!n||landed||age<delay(index)||time-n.cleared>.38&&n.hits===n.required;
      if(el.hidden)return;
      const v=n.point.clone().project(camera),cleared=n.hits===n.required;
      const distance=n.point.distanceTo(camera.position);
      el.style.left=clamp(50+50*v.x,6,94)+'%';el.style.top=clamp(50-50*v.y,10,86)+'%';
      el.style.width=clamp(100*radius(n)/(distance*Math.tan(camera.fov*PI/360)),9,26)+'vh';
      el.style.setProperty('--left',360*(1-charge)+'deg');
      el.style.setProperty('--hits',100*n.hits/n.required+'%');
      el.classList.toggle('cleared',cleared);el.classList.toggle('urgent',left<1&&!cleared);
    });
    prompt.hidden=false;
    const n=activeTarget(),dir=n?n.point.clone().project(camera).x:0;
    prompt.textContent=landed?'HULL HIT  −'+attacks[index][2]+'%':done?'INTERRUPTED':
      (dir<-.21?'◀  ':'')+(active?'HIT '+(part==='eyes'?'BOTH EYES':part==='heart'?'THE HEART':'THE RING')+'   '+left.toFixed(1)+' s':
      part==='heart'?'HOLD ON':'ARMORED   /   '+label.toUpperCase())+(dir>.21?'  ▶':'');
    prompt.style.color=done?'#8bffb9':landed||left<1?'#ff7144':'#ebfbff';
    for(let i=shower.length-1;i>=0;i--){
      const s=shower[i];s.life-=dt;
      if(s.life<0){shower.splice(i,1);continue;}
      const at=s.p.clone();s.v.y-=17*dt;s.p.addScaledVector(s.v,dt);
      field.rod(at,s.p,.033,field.hot);
    }
  }
  function reveal(t,dt,truck,shot){
    const rise=smooth(t,1.84,3.88);
    pos.set(-1.7+rise*2,-8.4*(1-rise),truck.z-24+8*smooth(t,2,7));
    bug.root.rotation.y=.1;
    bug.move(t,dt,{part:'mouth',lift:sin(PI*rise),stun:.5*rise,step:rise===1?step:null});
    if(t<2.1)shot([truck.x,3.6,truck.z-1],[0,1.61,truck.z-22],61,.023*sin(t*21));
    else if(t<4.5)shot([9,1.05,truck.z-6],[0,1.22+rise*3,pos.z+2],54,.049*sin(t*22)*(1-rise));
    else shot([-7.55,1.11,truck.z+9],[.1,3.31,truck.z-9],46,-.087);
    if(t>=2&&t-dt<2){audio.fx('blast');audio.fx('bellow');}
    if(t>=4.36&&t-dt<4.36)audio.say('monster',t);
    if(t>1.63&&t<4.24){
      for(let j=-2;j<=2;j++)field.smoke(new V(3*j,0,pos.z+2),t+j,2.84,0xb65c32);
    }
  }
  function wreck(t,dt,truck,shot){
    const fall=smooth(t,.64,2.48),slide=smooth(t,1,5.21);
    pos.set(-slide*2.47,0,7.15+slide*12);
    bug.root.rotation.y=-.7*slide;
    bug.move(51+t,dt,{grip:1-smooth(t,0,1.13),stun:1-fall,fall,broken});
    if(t<1.6)shot([0,3.34,truck.z-.79],[0,4.7,pos.z+4],63,-.09*t);
    else if(t<4.22)shot([-12+slide*3.8,1.81,27],[0,2.61,17+slide*6],51,.084*(1-fall));
    else if(t<5.84)shot([6.6,1.71,35.6],[-1,2,22],58,.019*sin(t*8));
    else shot([-5.9,1.16,36.12],[0,1.96,32.1],49,-.04);
    if(t===0||t>=.23&&t-dt<.23)burst(bug.at('heart'),true);
    if(t>=2.03&&t-dt<2.03){audio.fx('blast');audio.fx('break');}
    if(t>=4.44&&t-dt<4.44)audio.fx('gate');
    if(t>=6.18&&t-dt<6.18)audio.say('driving',t);
    if(t>1.66&&t<5.4)for(let j=-2;j<=2;j++)field.smoke(new V(2*j,0,pos.z+1),t+j,1.45,0x97583a);
  }
  return {bug,reset,position,aim,fire,hud,reveal,wreck,get killed(){return killed;},
    get shake(){return .41*blow+.17*Math.max(0,1-(time-stagger)*3)+.064*Math.max(0,cos(time*13.6));},
    get report(){return {stage:index,part:attacks[index][0],active,landed,
      targets:targets.filter(n=>n.hits<n.required).map(n=>[n.point.x,n.point.z]),hits:targets.map(n=>n.hits)};}};
}
