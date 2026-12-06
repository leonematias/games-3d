// One renderer and input loop for the three scenes. Only the current scene
// receives picks. Sequence time stops for reading, dialogs and hidden tabs.
import * as T from 'three';
import {home,field,shadow} from './places.js';
import {player,football} from './players.js';
import {take} from './voice.js';
import {group,mesh} from '../interactive-stories/shapes.js';


const $=id=>document.getElementById(id);
const smooth=t=>T.MathUtils.smoothstep(t,0,1);
const clamp=T.MathUtils.clamp;
const distance=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);
const keysMap={ArrowUp:0,KeyW:0,ArrowDown:1,KeyS:1,ArrowLeft:2,KeyA:2,ArrowRight:3,KeyD:3};
const landing={x:0,z:-1.54};
const phases={
  radio:['Arrows or tap to move','Listen'], dad:['Walk up to Dad','Talk'],
  cones:['Arrows or tap to move','Call for pass'],
  pass:['Here comes the pass!'], dribble:['Move left or right to aim','Shoot'],
  shot:['Watch the ball!'], save:['Saved! Here it comes again.'],
  flick:['Ball at your feet','Flick'], rise:['Up it goes!'],
  around:['Run around him to the gold ring.'], drop:['Before it bounces!','Volley'],
  retry:['Try again in slow motion','Try volley'], done:[]
};

function createScene(scene,i,refresh){
  const root=group(scene);
  const props=i===0?home(root,refresh):field(root,i===2,refresh);
  const hero=player(root,['boy','santos','brazil'][i],0,0);
  const partner=player(root,['dad','mate','sweden'][i],0,0);
  const keeper=i?player(root,'keeper',1,-4.96):null;
  const people=[hero,partner,...(keeper?[keeper]:[])];
  for(const person of people) person.shade=shadow(root,.87,.67);
  const ball=football(root), spot=shadow(root,.47,.39);
  const set={root,hero,partner,keeper,people,ball,spot,...props,status:'loading'};
  Promise.all(people.map(p=>p.ready)).then(()=>{
    set.status='ready';refresh();
  },()=>{set.status='failed';refresh();});
  return set;
}

export function room(canPlay,onWin,speak,paused){
  const canvas=document.querySelector('canvas');
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  let renderer;
  function nextPage(i){
    $('tray').hidden=true;
    $('next').hidden=false;
    $('next').textContent=i===2?'Final score →':'Next page →';
  }
  try {renderer=new T.WebGLRenderer({canvas,antialias:true});}
  catch {
    $('hint').textContent='The game needs WebGL. You can still read every page.';
    $('hint').hidden=false;
    return {reset:nextPage,pause(){},hint(){}};
  }
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(56,1,.06,45);
  scene.background=new T.Color(0xa9c6dc);
  scene.add(new T.HemisphereLight(0xeef3ff,0xefceac,1.29));
  const sun=new T.DirectionalLight(0xffe7bd,2.31);
  sun.position.set(-6,7,1);
  sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-7,right:7,top:8,bottom:-8,far:27});
  sun.shadow.normalBias=.014;
  sun.shadow.mapSize.set(1536,1536);
  const rim=new T.DirectionalLight(0xffedcc,1.21);
  rim.position.set(2,4,-5);scene.add(sun,rim);
  const ring=mesh(scene,new T.RingGeometry(.54,.605,64),new T.MeshBasicMaterial({color:0xffef65}));
  ring.rotation.x=-Math.PI/2;
  $('reload').onclick=()=>location.reload();
  const ray=new T.Raycaster(), contact=new T.Vector3();
  const crowd=new Audio('/games-3d/sounds/gol.m4a');
  crowd.preload='none';crowd.volume=.09;
  const sets=[], keys=new Set(), follow=new T.Vector3(), origin=new T.Vector3(), dest=new T.Vector3();
  let w,i,pos,phase,age,face,gait,stride,assisted,scored,timeout,audio,last;
  let path=[], arrived, dirty=true;
  const refresh=()=>{dirty=true;};
  function pause(){ crowd.pause();keys.clear();path=[];arrived=null;refresh(); }
  function hint(text){
    if(phase==='done') return;
    $('hint').textContent=text; $('hint').hidden=false;
    clearTimeout(timeout);
    timeout=setTimeout(()=>$('hint').hidden=true,3100);
  }
  function enter(state){
    pause();age=0;phase=state;
    const [instructions,label]=phases[state];
    $('directions').textContent=instructions||'';
    $('act').hidden=!label;
    $('act').querySelector('span').textContent=label||'';
    clearTimeout(timeout); $('hint').hidden=true;
    if(state==='drop'&&assisted) $('directions').textContent='Your shot. Take your time!';
  }
  function tones(notes){
    if(!audio) return;
    notes.forEach((f,j)=>{
      const data=audio.createOscillator(), gain=audio.createGain(), t=audio.currentTime+.145*j;
      data.frequency.setValueAtTime(f,t);
      if(f<200){
        data.type='triangle';
        data.frequency.exponentialRampToValueAtTime(42,t+.087);
      }
      gain.gain.setValueAtTime(0,t);
      gain.gain.linearRampToValueAtTime(.08,t+.004);
      gain.gain.exponentialRampToValueAtTime(.0001,t+.34);
      data.connect(gain).connect(audio.destination);
      data.start(t);data.stop(t+.35);
    });
  }
  function reset(n){
    if(w) w.root.visible=false;
    i=n;w=sets[n]??=createScene(scene,i,refresh);
    w.root.visible=true;
    sun.position.set(...(i?[-6,7,1]:[-2.4,4.8,-8]));
    sun.intensity=i?2.31:3.56;
    rim.intensity=i?1.28:1.76;
    rim.position.set(...(i?[2,4,-5]:[2,4,5]));
    w.ripple?.(0);
    pos=w.hero.root.position;
    pos.set(i===2?-.117:0,0,[1.34,2.42,1.6][i]);
    w.partner.root.position.set([-1.46,-2.92,0][i],0,[-1.37,-1.85,0][i]);
    w.partner.root.rotation.set(0,[.28,1.1,0][i],0);
    w.ball.position.set([2.55,-2.68,.22][i],.132,[.37,-1.32,1.16][i]);
    w.ball.rotation.set(0,0,0);
    face=i===2?Math.PI:i===1?-2.55:-.52;
    w.hero.root.rotation.y=face;
    follow.copy(pos);
    gait=stride=0;
    scored=false;assisted=reduced.matches;
    $('ending').hidden=$('next').hidden=true;
    $('tray').hidden=false;
    enter(['radio','cones','flick'][i]);
  }
  // Captions remain available for replay until the next hint or page.
  function announce(id){
    const cue=take(id), caption=document.createElement('button');
    const speaker=document.createElement('small');
    speaker.textContent=cue.speaker+' · Hear again';
    caption.append(speaker, cue.text);
    caption.onclick=()=>speak(cue);
    clearTimeout(timeout);
    $('hint').replaceChildren(caption);
    $('hint').hidden=false;
    speak(cue);
  }
  function finish(id){
    origin.copy(pos);
    enter('done');nextPage(i);onWin();
    announce(id);
    if(i===2){
      crowd.currentTime=0;
      crowd.play().catch(()=>{});
    } else tones(i?[392,523,659]:[392,494,587]);
  }

  // The final goal. Time holds at the top of the arc until Pelé gets
  // around the defender. After a miss, the drop also holds at kick height.
  function flick(){
    if(distance(pos,w.ball.position)>.93) return hint('Get close to the ball first.');
    pos.set(-.117,0,1.6);face=Math.PI;
    enter('rise');
  }
  function shoot(volley){
    origin.copy(w.ball.position);
    scored=volley || pos.x<-.38;
    dest.set(scored?-2.48:1,scored?.67:1.12,scored?-6.38:-4.57);
    face=volley?Math.PI-.11:Math.atan2(dest.x-pos.x,dest.z-pos.z);
    // Right boot in local clip coordinates at 44% (low) or 48% (volley).
    contact.set(volley?-.04:-.34,volley?.54:.132,volley?1.02:.49)
      .applyAxisAngle(new T.Vector3(0,1,0),face).add(pos);
    enter('shot');
  }
  function act(){
    if(phase==='flick') flick();
    else if(phase==='around') hint('Go around the defender. Tap the gold ring or use the arrows.');
    else if(phase==='drop') shoot(true);
    else if(phase==='retry'){
      assisted=true;enter('drop');
    } else if(phase==='cones'){
      if(distance(pos,w.gates[1].position)>.66) return hint('Which two cones did the page name?');
      origin.copy(w.ball.position);
      dest.set(pos.x+.15,.132,pos.z-.46);
      face=-2.16; enter('pass');
    } else if(phase==='dribble') shoot(false);
    else if(phase==='radio'){
      if(distance(pos,w.radio.position)>1.48) return hint('Where did the news come from?');
      face=Math.PI;enter('dad');
      tones([294,392]);
      announce('radio');
    } else if(phase==='dad'){
      if(distance(pos,w.partner.root.position)>1.39) return hint('Stand beside Dad to talk.');
      finish('promise');
    }
  }

  const movable=()=>['radio','dad','cones','dribble','flick','around'].includes(phase);
  function accept(){
    if(phase==='done'||!canPlay()||w.status!=='ready') return false;
    if(window.AudioContext){
      audio??=new AudioContext();
      if(audio.state==='suspended') audio.resume().catch(()=>{});
    }
    $('room').focus({preventScroll:true});refresh();
    return true;
  }
  $('act').onclick=()=>{if(accept()){pause();act();}};
  window.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||document.querySelector('dialog').open||!$('ending').hidden) return;
    if(e.code==='Space'&&e.target.closest('button,a')) return;
    const action=e.code==='Space'||e.code==='KeyE';
    if(!action && !(e.code in keysMap)) return;
    e.preventDefault();
    if(e.repeat||!accept()) return;
    path=[];arrived=null;
    if(action) act();
    else if(movable()) keys.add(keysMap[e.code]);
  });
  window.addEventListener('keyup',e=>keys.delete(keysMap[e.code]));
  window.addEventListener('blur',pause);
  function limit(p){
    return {x:clamp(p.x,-(i?3:2.78),i?3:2.78),
      z:clamp(p.z,i===0?-.59:i===1?-2.82:-2.43,i===0?2.27:2.82)};
  }
  function go(point,action){
    const end=limit(point);
    path=[];
    // Route taps behind the defender around his body, on the chosen side.
    if(i===2 && pos.z*end.z<=0 && Math.min(pos.x,end.x)<.77 && Math.max(pos.x,end.x)>-.77){
      const side=Math.sign(end.x||pos.x||1);
      path.push({x:side*.91,z:pos.z},{x:side*.91,z:end.z});
    }
    path.push(end);
    arrived=action;
  }
  canvas.onclick=e=>{
    if(!accept()) return;
    pause();
    const rect=canvas.getBoundingClientRect();
    ray.setFromCamera({x:2*(e.clientX-rect.left)/rect.width-1,y:1-2*(e.clientY-rect.top)/rect.height},camera);
    if(rect.bottom>window.innerHeight) canvas.scrollIntoView({block:'nearest'});
    const hit=object=>ray.intersectObject(object,true)[0];
    const ground=hit(w.floor)?.point;
    if(i===0){
      if(hit(w.radio)) return go({x:1.32,z:-.53},act);
      if(hit(w.partner.target)||hit(w.chair)) return go({x:-1.14,z:-.56},act);
      if(hit(w.ball)) return hint('The ball can wait. Who needs you now?');
    }
    if(phase==='cones'){
      const gate=w.gates.find(g=>hit(g)||(ground&&distance(ground,g.position)<.8));
      if(gate) return go(gate.position,act);
    }
    if(phase==='dribble'){
      const aim=hit(w.net);
      if(aim) return go({x:clamp(aim.point.x,-2,2),z:-1.1},act);
    }
    if(phase==='flick'&&hit(w.ball)) return go({x:-.117,z:1.6},act);
    if(phase==='around'&&(hit(w.ball)||hit(w.partner.target)||hit(w.net)||
      (ground&&distance(ground,landing)<.84))) return go(landing);
    if(phase==='drop'&&(hit(w.ball)||hit(w.net))) return act();
    if(movable()&&ground) go(ground);
  };

  function walk(dt){
    const target=path[0];
    let dx=target?target.x-pos.x:Number(keys.has(3))-Number(keys.has(2));
    let dz=target?target.z-pos.z:Number(keys.has(1))-Number(keys.has(0));
    const len=Math.hypot(dx,dz), step=dt*(i?3.18:2.44);
    if(target&&len<.025){
      path.shift();
      if(!path.length){const action=arrived;arrived=null;action?.();}
      return 0;
    }
    if(!len) return 0;
    const scale=(target?Math.min(step,len):step)/len;
    const to=limit({x:pos.x+dx*scale,z:pos.z+dz*scale});
    if(i===2){
      const r=Math.hypot(to.x,to.z);
      if(r<.7){to.x*=.7/r;to.z*=.7/r;}
    }
    if(i===1&&distance(to,w.partner.root.position)<.62) to.x=-2.29;
    const dist=distance(to,pos);
    if(target&&dist<.0001){pause();return 0;}
    face=Math.atan2(dx,dz);
    pos.x=to.x;pos.z=to.z;
    return dist;
  }

  function play(dt){
    age+=dt;
    const moved=movable()?walk(dt):0;
    const ball=w.ball.position;
    const strike=i===2?.288:.264;
    const hitTime={shot:strike,pass:.211,rise:.221}[phase];
    if(age>=hitTime && age-dt<hitTime) tones([phase==='shot'?185:136]);
    if(phase==='pass'||phase==='save'){
      const p=smooth(phase==='pass'?(age-.211)/.63:age/.85);
      ball.lerpVectors(origin,dest,p);
      ball.y+=.17*Math.sin(Math.PI*p);
      if(p===1){
        face=Math.PI;enter('dribble');
        hint('Which corner is open? Move to aim or tap the net.');
      }
    } else if(phase==='dribble'){
      ball.set(pos.x+.15,.132+.031*Math.abs(Math.sin(gait)),pos.z-.46);
    } else if(phase==='rise'){
      const p=clamp((age-.221)/.66,0,1);
      ball.set(.22*(1-p),.132+2.928*(2*p-p*p),1.16*(1-p));
      if(p===1) enter('around');
    } else if(phase==='around'){
      const progress=smooth((1.6-pos.z)/3.14);
      ball.set(.13*progress,3.06-.93*progress*progress,-2.2*progress);
      if(distance(pos,landing)<.48){
        pos.set(-.117,0,-1.35);face=Math.PI;
        enter('drop');
      }
    } else if(phase==='drop'){
      const p=clamp(age/(assisted?2:5.5),0,1);
      ball.set(.13,2.14-(assisted?1.6:2.008)*p,-2.26);
      if(!assisted && p===1){
        enter('retry');hint('It bounced. Next time it will wait for you.');
      }
    } else if(phase==='retry'){
      ball.y=.132+.42*Math.sin(Math.PI*clamp(age/.59,0,1));
    } else if(phase==='shot'){
      // Bring the volley down to the boot, then trace its path into the net.
      const p=clamp((age-strike)/.54,0,1);
      if(!p) ball.lerpVectors(origin,contact,smooth(age/strike));
      else {
        ball.lerpVectors(contact,dest,p);
        ball.y+=.36*4*p*(1-p);
      }
      if(p===1){
        if(scored) finish(i===2?'volley':'practice');
        else {
          origin.copy(ball);dest.set(pos.x+.15,.132,pos.z-.46);
          enter('save');
        }
      }
    }
    if(phase==='done'){
      const p=reduced.matches?1:smooth(age/.79);
      if(!i){
        pos.lerpVectors(origin,new T.Vector3(-.99,0,-1.49),p);
        face=-1.81;
      } else {
        if(!reduced.matches) w.ripple(age);
        ball.y=.132+.538*Math.max(0,1-8*age*age);
        ball.z=dest.z+.48*p;
        pos.y=0;
        face=.43;
      }
    }
    if(moved||['rise','pass','drop','shot','save'].includes(phase)) w.ball.rotation.x-=moved*3+dt*3;
    return moved;
  }

  function pose(dt,moved){
    const won=phase==='done', t=won?(reduced.matches?1:smooth(age/.84)):0;
    const shot=phase==='shot';
    const angle=face-w.hero.root.rotation.y;
    const delta=Math.atan2(Math.sin(angle),Math.cos(angle));
    w.hero.root.rotation.y+=delta*(1-Math.exp(-dt*19));
    gait+=(i?3.06:4.1)*moved;
    stride=T.MathUtils.damp(stride,moved>.001?1:0,17,dt);
    const move=shot?'kick':phase==='rise'?'pass':null;
    const watch=i===2&&['rise','around','drop','flick'].includes(phase)?w.ball.position:null;
    w.hero.pose({watch,step:gait,run:stride,move,time:age/(shot?.6:.46),hug:i?0:t,cheer:i?t:0});
    let target=path.at(-1);
    if(phase==='around') target=landing;
    else if(phase==='dribble') target={x:pos.x<-.38?-2.48:1,z:-5.32};
    ring.visible=!!target;
    if(target) ring.position.set(target.x,.028,target.z);
    if(!i){
      w.waves.visible=phase==='radio';
      w.partner.pose({hug:t});
    } else {
      const dive=shot&&scored?smooth((age-.33)/.44):won?1-t:0;
      w.keeper.root.position.set(1-2.34*dive-1.75*t,0,-4.96);
      w.keeper.pose({guard:won?0:1-dive,dive});
      if(i===1) w.partner.pose({move:phase==='pass'?'pass':null,time:age/.44,cheer:t});
      else {
        const passed=smooth((-.67-pos.z)/.68);
        w.partner.root.position.x=-.91*passed;
        w.partner.root.rotation.y=Math.atan2(pos.x-w.partner.root.position.x,pos.z);
        w.partner.pose({watch,guard:.60*(1-t)});
      }
    }
    for(const person of w.people){
      const p=person.root.position;
      person.shade.position.set(p.x,.012,p.z);
    }
    w.spot.material.opacity=.76/(1+w.ball.position.y);
    w.spot.position.set(w.ball.position.x,.018,w.ball.position.z);

    follow.lerp(pos,reduced.matches?1:1-Math.exp(-6*dt));
    const blend=(a,b)=>T.MathUtils.lerp(a,b,t);
    const {x,z}=follow;
    if(!i){
      camera.position.set(blend(.6*x,-.81),blend(2.06,1.31),blend(5.04+.29*z,.33));
      camera.lookAt(blend(.18*x,-1.19),blend(.73,.96),blend(-.44,-1.52));
    } else {
      const offset=i===2?2.18+smooth(-z)*1.0:.46;
      camera.position.set(blend(offset+.47*x,pos.x+1.57),blend(i===2?2.16:2.92,1.17),
        blend((i===2?4.92:5.88)+.58*z,pos.z+2.86));
      camera.lookAt(blend(x*.34,pos.x),blend(.98,1.02),blend(-1.13,pos.z));
    }
    return Math.abs(delta)>.002||stride>.001||follow.distanceTo(pos)>.003;
  }
  new ResizeObserver(()=>{
    if(!canvas.clientHeight) return;
    renderer.setPixelRatio(Math.min(1.6,devicePixelRatio));
    renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);
    camera.aspect=canvas.clientWidth/canvas.clientHeight;
    camera.fov=Math.max(52,2*T.MathUtils.radToDeg(Math.atan(.425/camera.aspect)));
    camera.updateProjectionMatrix();refresh();
  }).observe(canvas);
  canvas.addEventListener('webglcontextrestored',refresh);
  function frame(now){
    requestAnimationFrame(frame);
    const dt=Math.min(.1,(now-(last??now))/1000);
    last=now;
    if(!dirty||document.hidden||paused()) return;
    if(canvas.dataset.cast!==w.status){
      canvas.dataset.cast=w.status;
      $('loading').hidden=w.status!=='loading';
      $('reload').hidden=w.status!=='failed';
    }
    const moved=play(dt);
    dirty=pose(dt,moved)||keys.size||path.length||
      ['pass','shot','save','rise'].includes(phase)||
      (phase==='drop'&&(!assisted||age<2.1))||
      (['done','retry'].includes(phase)&&age<1.5);
    renderer.render(scene,camera);
  }
  requestAnimationFrame(frame);
  return {reset,pause,hint};
}
