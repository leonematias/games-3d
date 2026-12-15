import * as T from 'three';
import {itemStancesFromConfig} from '../../character/runtime/ItemStance.js';

const V=T.Vector3,Q=T.Quaternion,{clamp,damp,smoothstep}=T.MathUtils;
const {sin,cos,PI}=Math;
const sides=['Left','Right'],up=new V(0,1,0),across=new V(1,0,0);
const sole=new Q(0,.574,.819,0).normalize();
// Stride length, base width, forward lean and rate of scanning the horizon.
// Ortiz, Reed, Holt, Ellis, Vale, Sol, Chen, Park, Imani, Finn, commander.
const bearing=[
  [1,.19,.03,.8],[1.1,.22,-.02,.65],[.94,.18,.07,1.4],[.98,.19,.04,.95],
  [1.08,.21,0,.55],[.95,.17,.05,1.1],[1,.19,.02,.9],[1.03,.2,.04,.7],
  [.98,.19,.02,1.05],[.91,.17,.08,1.6],[1.08,.22,-.01,.56]
];
const world=n=>n.getWorldPosition(new V());
function turnLink(bone,child,dir){
  const local=dir.applyQuaternion(bone.parent.getWorldQuaternion(new Q()).invert()).normalize();
  const from=child.position.clone().normalize().applyQuaternion(bone.quaternion);
  bone.quaternion.premultiply(new Q().setFromUnitVectors(from,local));
}

// Two rigid links, with a pole to keep the knee/elbow on its anatomical side.
function reach(a,b,c,target,pole){
  const start=world(a),mid=world(b),u=start.distanceTo(mid),v=mid.distanceTo(world(c));
  const line=target.clone().sub(start),d=clamp(line.length(),Math.abs(u-v)+.001,u+v-.001);
  line.normalize();
  const along=(u*u-v*v+d*d)/(2*d);
  const elbow=pole.addScaledVector(line,-line.dot(pole)).normalize()
    .multiplyScalar(Math.sqrt(Math.max(0,u*u-along*along))).addScaledVector(line,along);
  turnLink(a,b,elbow.clone());
  turnLink(b,c,line.multiplyScalar(d).sub(elbow));
}

export function fitSuit(s,model,foley){
  const root=s.soldier,b={},bones=new Map();
  let config;
  model.traverse(n=>{
    if(n.isBone){
      const key=n.name.replace('mixamorig','');
      b[key]=n;bones.set(key,n);
    }
    if(n.userData.character)config=n.userData.character;
  });
  const item=model.getObjectByName('equip_energy_rifle');
  const animator={currentName:'aim',time:0,duration:()=>1,paused:true};
  const stance=itemStancesFromConfig({model,bones,animator,config})[0];
  const pack=model.getObjectByName('Pack'),bands=model.getObjectByName('Baffles');
  const [stride,width,lean,scan]=bearing[s.index];
  const limbs=sides.map((side,i)=>({
    side,sign:i?-1:1,cap:b[side+'Arm'].getObjectByName('Pauldron'),
    hip:b[side+'UpLeg'],knee:b[side+'Leg'],ankle:b[side+'Foot'],
    arm:b[side+'Arm'],fore:b[side+'ForeArm'],hand:b[side+'Hand'],
    planted:null,angle:0
  }));
  const fingers=[...bones].filter(([k])=>/Hand\w+[123]$/.test(k));
  // Constant glTF tracks aren't necessarily written twice by PropertyMixer.
  // Undo overlays before sampling so a paused clip never accumulates offsets.
  const saved=[model,item,...Object.values(b).filter(n=>!/End|Toe|Eye|Jaw/.test(n.name))]
    .map(n=>({n,p:n.position.clone(),q:n.quaternion.clone(),scale:n.scale.clone()}));
  let modified=false;
  function restore(){
    if(!modified)return;
    for(const {n,p,q,scale} of saved){n.position.copy(p);n.quaternion.copy(q);n.scale.copy(scale);}
    modified=false;
  }
  function prepare(){
    restore();
    for(const {n,p,q,scale} of saved){p.copy(n.position);q.copy(n.quaternion);scale.copy(n.scale);}
    modified=true;
    for(const {arm,fore,hand} of limbs){
      arm.position.multiplyScalar(1.08);fore.position.multiplyScalar(1.12);
      hand.position.multiplyScalar(1.07);hand.scale.multiplyScalar(1.08);
    }
    item.scale.divideScalar(1.08);item.position.divideScalar(1.08);
  }
  function curl(amount,side=''){
    for(const [name,n] of fingers){
      if(!name.startsWith(side))continue;
      n.rotateX(amount*(name.includes('Thumb')?.24:name.includes('Index')?.55:.83));
    }
  }
  function armor(load=0,roll=0){
    for(const {arm,cap} of limbs){
      const elevation=clamp(1+new V(0,1,0).applyQuaternion(arm.getWorldQuaternion(new Q())).y,0,1);
      cap.position.y=-.016-.025*elevation;
      cap.position.z=.011*load;
      // Let the arm slide under the cup as the elbow rises.
      const vertical=new V(0,-1,0).applyQuaternion(arm.getWorldQuaternion(new Q()).invert());
      cap.quaternion.identity().slerp(new Q().setFromUnitVectors(up,vertical),.33*elevation);
    }
    pack.position.y=-.018*load;pack.rotation.set(-.045*load,0,-roll*.7);
    bands.quaternion.identity().slerp(b.Spine.quaternion,.45);
  }
  function climb(side,rung,foot){
    item.visible=false;
    const sign=side==='Left'?1:-1;
    reach(b[side+'UpLeg'],b[side+'Leg'],b[side+'Foot'],foot,new V(-sign*.56,0,-1));
    const boot=b[side+'Foot'];
    boot.quaternion.copy(boot.parent.getWorldQuaternion(new Q()).invert())
      .multiply(new Q().setFromAxisAngle(up,PI)).multiply(sole);
    gesture(side,rung,1);
  }
  function gesture(side,target,amount){
    if(!amount)return;
    const arm=b[side+'Arm'],fore=b[side+'ForeArm'],hand=b[side+'Hand'];
    const pole=new V(side==='Left'?.55:-.55,-1,0).applyQuaternion(root.quaternion);
    reach(arm,fore,hand,world(hand).lerp(target,amount),pole);
    hand.quaternion.slerp(new Q(),amount*.86);
  }
  // Hang the elbows outside the ribs, then bring the wrists forward and
  // slightly back in. Follow the chest when the actor leans or turns.
  function relaxArms(t){
    const {across,up,forward}=stance.frame();
    for(const {sign,arm,fore,hand} of limbs){
      const swing=.045*sin(t*1.6+sign);
      turnLink(arm,fore,up.clone().negate().addScaledVector(across,sign*.33)
        .addScaledVector(forward,-.14+sign*.05+swing));
      turnLink(fore,hand,up.clone().negate().addScaledVector(across,-sign*.054)
        .addScaledVector(forward,.32+sign*.04+swing));
    }
  }
  const prev=new V();
  let phase=(s.index*.371)%1,speed=0,load=0,yaw,lag=0,lastPose,fall=0;
  const {ready:carryPose,port,aim:raised}=stance.spec.poses;
  const ready={...structuredClone(carryPose),elbowHint:[.86,-.6,-1]};
  stance.spec={...stance.spec,poses:{...stance.spec.poses,ready},
    support:{...stance.spec.support,elbow:[1.05,-.2,-1]}};
  let low=0,sight=0;
  function pose(dt=0,opt={}){
    prepare();
    const p=root.position,t=s.mixer.time+1.81*s.index,angle=root.rotation.y;
    const distance=Math.hypot(p.x-prev.x,p.z-prev.z);
    const cut=yaw===undefined||dt<=0||dt>.24||distance>Math.max(.6,dt*14)||Math.abs(p.y-prev.y)>.58;
    const turn=cut?0:Math.atan2(sin(angle-yaw),cos(angle-yaw));
    lag=cut?0:clamp((lag-turn)*Math.exp(-dt*8),-.64,.64);
    const velocity=cut?0:Math.min(7,distance/dt),lastSpeed=speed;
    speed=cut?0:damp(speed,velocity,13,dt);
    prev.copy(p);yaw=angle;
    const run=smoothstep(speed,.05,2.9),walk=smoothstep(speed,.01,.96);
    const down=s.pose==='death'||s.pose==='dead_idle';
    const aim=s.pose==='aim'||s.pose==='shoot';
    const carry=!down&&!opt.station&&(aim||opt.carry||['run','jog','walk'].includes(s.pose));
    item.visible=!!carry;
    const kick=s.kick||0,hit=s.impact||0;
    s.kick=kick*Math.exp(-dt*14);s.impact=hit*Math.exp(-dt*7);
    const sound=(kind,power)=>foley?.(kind,root,s.index,power);
    if(down){
      if(lastPose!=='death')fall=0;
      if(s.pose==='death'&&fall<.49&&(fall+=dt)>=.49)sound('fall',1);
      armor(.9);lastPose=s.pose;return;
    }
    const brace=opt.brace||0,kneel=opt.kneel||0;
    const cycle=(1.33+run*.94+Math.max(0,speed-3)*.3)*stride;
    const advance=cut?0:distance/cycle+Math.abs(turn)*.34;
    phase=(phase+advance)%1;
    const sway=sin(phase*PI*2),plant=cos(phase*PI*4),breath=sin(t*(1.95+scan*.34));
    const stop=cut?0:Math.max(0,lastSpeed-speed);
    load=cut?0:load*Math.exp(-dt*9)+Math.min(.42,stop*.27);
    const roll=.04*sway*walk+.013*sin(t*.73)+.12*lag;
    const pitch=lean+run*.14+brace*.19+load*.12+.012*breath;
    const crouch=s.pose.startsWith('crouch');
    const ground=!crouch||kneel>0;
    model.rotateY(lag);
    if(ground){
      const h=1.004-.037*walk-.064*run-.027*plant*walk-.063*brace-.05*load-.04*hit-.42*kneel;
      b.Hips.position.y=(h-model.position.y)/model.scale.y;
      b.Hips.position.x=.015*sin(.83*t)+.029*walk*sway;
      b.Hips.position.z=.022+run*.048-.026*kick;
    }
    b.Spine.rotateX(pitch-.11*kick-.19*hit+.21*kneel);
    b.Spine.rotateZ(roll+hit*.13*(s.hitSide||1));
    b.Spine2.rotateY(-.56*lag+.055*walk*sway+hit*.14*(s.hitSide||1));
    b.Spine2.rotateX(.013*breath-.044*kick+(aim?s.elevation||0:0));
    b.Head.rotateX(-pitch*.72+.12*hit+.023*sin(t*scan)+.23*kneel);
    b.Head.rotateY(-lag*.59+(opt.look??((aim?.046:.15)*sin(t*scan))));
    const q=root.getWorldQuaternion(new Q());
    if(ground)for(const leg of limbs){
      const {sign,hip,knee,ankle}=leg;
      const u=(phase+(sign<0?.5:0))%1;
      const hold=.55-.2*run,sw=clamp((u-hold)/(1-hold),0,1);
      const contact=u<hold;
      const moving=walk>.03||Math.abs(turn)>.003;
      const lift=sin(PI*sw)*(.102*walk+.119*run+Math.abs(lag)*.16);
      const step=cycle*hold*(.5-(contact?u/hold:1-smoothstep(sw,0,1)));
      const z=(aim?.115:.058)*sign*(1-walk)+step*walk;
      const target=root.localToWorld(new V(sign*(width-run*.052),.137+lift,z));
      if(cut||!moving||kneel||!contact)leg.planted=null;
      else if(!leg.planted){
        leg.planted=target.clone();leg.angle=angle;
        if(advance>0&&u<advance+.001){load+=.56;sound('step',.48+.47*run);}
      }
      if(leg.planted&&leg.planted.distanceToSquared(target)<.14){
        target.copy(leg.planted);
      }else leg.angle=angle;
      const fold=sign<0?kneel:0;
      if(kneel)target.lerp(root.localToWorld(new V(.19*sign,fold?.21:.137,fold?-.4:.39)),kneel);
      reach(hip,knee,ankle,target,new V(.19*sign,0,1).applyQuaternion(q));
      const foot=new Q().setFromAxisAngle(up,leg.angle+sign*(.16-.11*walk))
        .multiply(new Q().setFromAxisAngle(across,.46*run*sin(2*PI*sw)+fold*1.06)).multiply(sole);
      ankle.quaternion.copy(knee.getWorldQuaternion(new Q()).invert()).multiply(foot);
    }
    if(carry){
      animator.currentName='idle';
      sight=cut?Number(aim):damp(sight,Number(aim),15,dt);
      low=cut?run:damp(low,run,8,dt);
      for(const key of ['grip','aim','top']){
        const v=stance.spec.poses.ready[key];
        for(let j=0;j<3;j++){
          const lower=T.MathUtils.lerp(carryPose[key][j],port[key][j],low);
          v[j]=T.MathUtils.lerp(lower,raised[key][j],sight);
        }
      }
      stance.settle();curl(.46);
    }else{
      if(s.pose==='idle'||s.pose==='look_around')relaxArms(t);
      curl(.27+.08*breath);
      if(opt.station&&aim){
        for(const {sign,side} of limbs)gesture(side,root.localToWorld(new V(sign*.24,1.37,.49)),1);
        curl(.4);
      }
      if(kneel){
        gesture('Left',root.localToWorld(new V(.19,.59,.43)),kneel);
        gesture('Right',root.localToWorld(new V(-.14,.58+.046*sin(t*2),.59)),kneel);
      }
    }
    if(brace>.35&&lastPose!=='brace')sound('servo',.69);
    if(hit>.98)sound('hit',.9);
    if(!cut&&lastPose!==s.pose&&crouch)sound('servo',.76);
    lastPose=brace>.35?'brace':s.pose;
    armor(Math.min(1.3,load+kick*.52+brace+hit),roll);
  }
  s.suit={restore,prepare,armor,gesture,curl,climb};
  s.ready=pose;
}
